/* Anshi German Learning App – der / die / das practice tool */
(() => {
  "use strict";

  const ARTICLES = ["der", "die", "das"];
  const CUSTOM_KEY = "artikel.custom";
  const MISTAKES_KEY = "artikel.mistakes";
  const BEST_KEY = "artikel.best";
  const SETTINGS_KEY = "artikel.settings";
  const EXAM_HISTORY_KEY = "artikel.examHistory"; // finished tests: [{ d, k, p, m, note, min, topics }]
  const DEFAULT_CUSTOM_CATEGORY = "Meine Wörter";
  const CUSTOM_ICON = "⭐";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
    },
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const keyOf = (e) => `${e.article} ${e.noun}`;
  const collator = new Intl.Collator("de");
  // Keyboard shortcuts are ignored while typing in these (checkboxes don't block them).
  const TEXT_INPUT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), select, textarea';
  // Show the share of correct answers ("85 %"), coloured green / orange / red.
  function showPct(node, correct, wrong) {
    const total = correct + wrong;
    const pct = total ? Math.round((correct / total) * 100) : null;
    node.textContent = pct == null ? "–" : `${pct} %`;
    node.className = "pct" + (pct == null ? "" : pct >= 80 ? " good" : pct >= 50 ? " ok" : " low");
    node.title = total ? `${correct} von ${total} richtig · ${correct} of ${total} correct` : "";
  }
  // English search: match at word starts; a phrase like "to go" must end on a word boundary ("to go" ≠ "to govern").
  const enMatch = (en, q) => {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${safe}${q.includes(" ") ? "(?![a-z])" : ""}`).test(en);
  };

  function toast(msg, ms = 2500) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, ms);
  }

  /* ------------------------------------------------------------------ */
  /* Data                                                                */
  /* ------------------------------------------------------------------ */

  const LINE_RE = /^(der|die|das)\s+(.+?)\s*,\s*(.*)$/;

  function parseBaseData() {
    const entries = [];
    const categories = [];
    for (const block of window.NOUN_DATA || []) {
      categories.push({ name: block.category, icon: block.icon, extended: !!block.extended, pinned: !!block.pinned });
      const seenInCat = new Set();
      for (const raw of block.words.split("\n")) {
        const m = raw.trim().match(LINE_RE);
        if (!m) continue;
        const entry = { article: m[1], noun: m[2], english: m[3], category: block.category, custom: false };
        if (seenInCat.has(keyOf(entry))) continue;
        seenInCat.add(keyOf(entry));
        entries.push(entry);
      }
    }
    return { entries, categories };
  }

  const base = parseBaseData();
  let custom = store.get(CUSTOM_KEY, []);

  // Derived state, rebuilt whenever custom words change.
  let allEntries = [];     // every (word, category) membership
  let gameWords = [];      // unique words for the game's "all categories" (without the extended vocabulary)
  let categories = [];     // [{name, icon}]
  let uniqueWords = [];    // one entry per "article noun" – used by the game
  let articlesByNoun = new Map(); // noun(lowercase) -> Set of articles

  function rebuild() {
    allEntries = base.entries.concat(custom.map((c) => ({ ...c, custom: true })));
    // Pinned categories (Grundschule) first, the rest in their original order.
    categories = base.categories.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const known = new Set(categories.map((c) => c.name));
    for (const c of custom) {
      if (!known.has(c.category)) { categories.push({ name: c.category, icon: CUSTOM_ICON }); known.add(c.category); }
    }
    const seen = new Map();
    articlesByNoun = new Map();
    for (const e of allEntries) {
      if (!seen.has(keyOf(e))) seen.set(keyOf(e), e);
      const n = e.noun.toLowerCase();
      if (!articlesByNoun.has(n)) articlesByNoun.set(n, new Set());
      articlesByNoun.get(n).add(e.article);
    }
    uniqueWords = Array.from(seen.values());
    const extendedCats = new Set(categories.filter((c) => c.extended).map((c) => c.name));
    gameWords = uniqueWords.filter((e) => !extendedCats.has(e.category));
    computeLevels(extendedCats);
  }

  // Learning levels (Klasse 1–2, 3–4, 5–6, Weiterführend) and theme worlds, from js/data/levels.js.
  const LV = window.NOUN_LEVELS || { levels: [], themes: [] };
  const LEVEL_KEY = "artikel.level";
  const levelById = new Map(LV.levels.map((l) => [l.id, l]));
  const themeById = new Map(LV.themes.map((t) => [t.id, t]));
  const levelOfKey = new Map();   // "der Hund" -> "k12"
  const themesOfKey = new Map();  // "der Hund" -> Set of theme ids
  const levelOf = (e) => levelOfKey.get(keyOf(e));
  const themesOf = (e) => themesOfKey.get(keyOf(e)) || new Set();
  const levelLabel = (id) => { const l = levelById.get(id); return l ? `${l.icon} ${l.de}` : ""; };
  // The chosen level, shared by the game and the word list. New players start at Klasse 1–2;
  // players who already picked a game category keep the old view ("" = all levels) until they choose.
  let nounLevel = store.get(LEVEL_KEY, store.get(SETTINGS_KEY, {}).category != null ? "" : "k12");
  if (nounLevel && !levelById.has(nounLevel)) nounLevel = "";
  const setNounLevel = (lv) => { nounLevel = lv; store.set(LEVEL_KEY, lv); };

  function computeLevels(extendedCats) {
    const k34 = new Set(`${LV.k34 || ""} ${LV.k34more || ""}`.trim().split(/\s+/));
    const pinnedCats = new Set(categories.filter((c) => c.pinned).map((c) => c.name));
    const themeOfCat = new Map();
    LV.themes.forEach((t) => t.cats.forEach((c) => themeOfCat.set(c, t.id)));
    const info = new Map(); // key -> { core, common, themes }
    for (const e of allEntries) {
      const k = keyOf(e);
      if (!info.has(k)) info.set(k, { core: false, common: false, themes: new Set() });
      const i = info.get(k);
      if (pinnedCats.has(e.category)) i.core = true;
      else if (!extendedCats.has(e.category)) i.common = true;
      if (themeOfCat.has(e.category)) i.themes.add(themeOfCat.get(e.category));
    }
    const rank = window.WORD_RANK || {};
    levelOfKey.clear();
    themesOfKey.clear();
    for (const [k, i] of info) {
      const noun = k.slice(4);
      const lv = k34.has(noun) ? "k34"
        : i.core ? "k12"
        : i.common && (rank[`n:${k}`] ?? Infinity) <= (LV.k56MaxRank || 5000) ? "k56"
        : "plus";
      levelOfKey.set(k, lv);
      themesOfKey.set(k, i.themes.size ? i.themes : new Set(["allerlei"]));
    }
  }

  // Unique words of a level, optionally of one theme.
  const levelWords = (level, theme) =>
    uniqueWords.filter((e) => levelOf(e) === level && (!theme || themesOf(e).has(theme)));

  // Plural ("Hunde") for a noun entry; "" = no plural, undefined = unknown.
  const PLURALS = window.NOUN_PLURALS || {};
  const pluralOf = (e) => (e.plural != null && e.plural !== "" ? e.plural : PLURALS[keyOf(e)]);
  const pluralText = (e) => {
    const p = pluralOf(e);
    return p ? `die ${p}` : p === "" ? "kein Plural · no plural" : "";
  };

  // Emoji pictures: keys are "article noun" (for nouns whose meaning depends on the article) or just "noun".
  const PICTURES = new Map();
  for (const line of (window.NOUN_PICTURES || "").split("\n")) {
    const s = line.trim();
    const i = s.lastIndexOf(" ");
    if (i > 0) PICTURES.set(s.slice(0, i), s.slice(i + 1));
  }
  const pictureOf = (e) => e.picture || PICTURES.get(keyOf(e)) || PICTURES.get(e.noun) || "";
  const isImageUrl = (p) => /^(https?:|data:image\/)/i.test(p);
  function picHtml(p, cls) {
    if (!p) return "";
    return isImageUrl(p)
      ? `<img class="${cls}" src="${esc(p)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : `<span class="${cls}">${esc(p)}</span>`;
  }

  const iconOf = (cat) => (categories.find((c) => c.name === cat) || {}).icon || CUSTOM_ICON;
  const hasSeveralArticles = (noun) => (articlesByNoun.get(noun.toLowerCase()) || new Set()).size > 1;


  /* ------------------------------------------------------------------ */
  /* Syllables (Silbenbögen)                                            */
  /* ------------------------------------------------------------------ */

  // Precomputed syllables ("A·bend") for dictionary words; TeX hyphenation patterns as fallback.
  const SYLLABLES = window.SYLLABLES || {};
  const hyph = (() => {
    const trie = {};
    for (const pat of (window.HYPH_DE_PATTERNS || "").split(" ")) {
      if (!pat) continue;
      const letters = pat.replace(/\d/g, "");
      const points = [];
      let i = 0;
      for (const ch of pat) { if (/\d/.test(ch)) points[i] = Number(ch); else i++; }
      let node = trie;
      for (const ch of letters) node = node[ch] || (node[ch] = {});
      node.$ = points;
    }
    // Liang's algorithm with a minimum of 1 letter before and 2 after a break.
    return (word) => {
      const w = "." + word.toLowerCase() + ".";
      const pts = new Array(w.length + 1).fill(0);
      for (let i = 0; i < w.length; i++) {
        let node = trie;
        for (let j = i; j < w.length && (node = node[w[j]]); j++) {
          if (node.$) node.$.forEach((v, k) => { if (v > (pts[i + k] || 0)) pts[i + k] = v; });
        }
      }
      const parts = [];
      let start = 0;
      for (let i = 1; i < word.length - 1; i++) {
        if (pts[i + 1] % 2 === 1) { parts.push(word.slice(start, i)); start = i; }
      }
      parts.push(word.slice(start));
      return parts;
    };
  })();
  const VOWEL = /[aeiouyäöü]/i;
  // Every syllable needs a vowel ("A-ben-d" → "A-bend").
  function fixSyllables(parts) {
    const out = [];
    for (const p of parts) {
      if (out.length && !VOWEL.test(p)) out[out.length - 1] += p;
      else if (out.length && !VOWEL.test(out[out.length - 1])) out[out.length - 1] += p;
      else out.push(p);
    }
    return out;
  }
  function syllablesOf(word) {
    const known = SYLLABLES[word] || SYLLABLES[word.toLowerCase()];
    if (known) return known.split("·");
    if (word.includes("-")) {
      // "E-Mail" → "E-" + "Mail" (no regex lookbehind, for older Safari)
      const bits = word.split("-");
      return bits.flatMap((bit, i) => { const sy = bit ? syllablesOf(bit) : [""]; if (i < bits.length - 1) sy[sy.length - 1] += "-"; return sy; }).filter(Boolean);
    }
    if (word.length <= 2 || !VOWEL.test(word)) return [word];
    return fixSyllables(hyph(word));
  }
  // Wrap each syllable of every word in the text; arcs are drawn by CSS when syllables are switched on.
  function sylHtml(text) {
    let n = 0;
    return String(text).split(/([A-Za-zÄÖÜäöüßẞ\-]+)/).map((chunk, i) => {
      if (i % 2 === 0) return esc(chunk);
      return syllablesOf(chunk).map((sy) => `<span class="syl s${(n++ % 2) + 1}">${esc(sy)}</span>`).join("");
    }).join("");
  }
  window.__syl = { syllablesOf, hyph };

  const SYL_KEY = "artikel.syllables";
  const sylToggle = $("#sylToggle");
  sylToggle.checked = store.get(SYL_KEY, true); // on by default
  const applySyl = () => document.body.classList.toggle("syl-on", sylToggle.checked);
  sylToggle.addEventListener("change", () => { store.set(SYL_KEY, sylToggle.checked); applySyl(); });
  applySyl();

  /* ------------------------------------------------------------------ */
  /* Speech                                                              */
  /* ------------------------------------------------------------------ */

  const VOICE_KEY = "artikel.voice";
  const SLOW_KEY = "artikel.slow";
  const hasSpeech = "speechSynthesis" in window;
  const voiceSelect = $("#voiceSelect");
  const slowToggle = $("#voiceSlow");
  let germanVoices = [];
  let speakingEl = null;
  let warnedNoVoice = false;

  // Natural / online voices sound far better than the old robotic system voices.
  const voiceScore = (v) =>
    (/natural|neural|online|google|premium|enhanced|siri/i.test(v.name) ? 10 : 0) +
    (v.lang.replace("_", "-").toLowerCase() === "de-de" ? 2 : 0) + (v.localService ? 0 : 1);

  function loadVoices() {
    if (!hasSpeech) return;
    germanVoices = speechSynthesis.getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith("de"))
      .sort((a, b) => voiceScore(b) - voiceScore(a));
    const saved = store.get(VOICE_KEY, "");
    voiceSelect.innerHTML = germanVoices.length
      ? germanVoices.map((v) => `<option value="${esc(v.name)}">${esc(v.name.replace(/^Microsoft |^Google /, ""))} (${esc(v.lang)})</option>`).join("")
      : `<option value="">Standard · default</option>`;
    if (germanVoices.some((v) => v.name === saved)) voiceSelect.value = saved;
  }

  function currentVoice() {
    return germanVoices.find((v) => v.name === voiceSelect.value) || germanVoices[0] || null;
  }

  function markSpeaking(el) {
    if (speakingEl) speakingEl.classList.remove("speaking");
    speakingEl = el || null;
    if (speakingEl) speakingEl.classList.add("speaking");
  }

  const MODE_KEY = "artikel.voiceMode";
  const voiceMode = $("#voiceMode");
  let speakToken = 0; // a newer speak() call stops a running syllable sequence

  function makeUtterance(text) {
    const u = new SpeechSynthesisUtterance(text);
    const voice = currentVoice();
    u.lang = voice ? voice.lang : "de-DE";
    if (voice) u.voice = voice;
    u.rate = slowToggle.checked ? 0.6 : 0.9;
    return u;
  }

  function checkVoices() {
    if (!hasSpeech) { toast("Vorlesen wird nicht unterstützt. · Read-aloud is not supported in this browser.", 4000); return false; }
    if (!germanVoices.length) loadVoices();
    if (!germanVoices.length && !warnedNoVoice) {
      warnedNoVoice = true;
      toast("Keine deutsche Stimme gefunden. · No German voice found – install one in your system's speech settings, or use Chrome / Edge.", 7000);
    }
    return true;
  }

  // Speak German text. `el` (optional) gets a "speaking" highlight while the voice plays.
  // opts.syllables forces syllable mode; opts.sentence keeps whole-word speech (example sentences).
  function speak(text, el, opts = {}) {
    if (!checkVoices()) return;
    const bySyllables = opts.syllables ?? (voiceMode.value === "syl" && !opts.sentence && text.trim().split(/\s+/).length <= 4);
    if (bySyllables) { speakSyllables(text, el); return; }
    speakToken++;
    speechSynthesis.cancel();
    const u = makeUtterance(text);
    u.onstart = () => markSpeaking(el);
    u.onend = u.onerror = () => { if (speakingEl === el) markSpeaking(null); };
    speechSynthesis.speak(u);
  }

  // One utterance as a promise (with a safety timeout – some browsers skip onend).
  function utter(text, rate) {
    return new Promise((resolve) => {
      const u = makeUtterance(text);
      u.rate = rate;
      const timer = setTimeout(resolve, 1500 + text.length * 250);
      u.onend = u.onerror = () => { clearTimeout(timer); resolve(); };
      speechSynthesis.speak(u);
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // "Schmet … ter … ling … Schmetterling": each syllable with a pause, then the whole word(s).
  async function speakSyllables(text, el) {
    if (!checkVoices()) return;
    const token = ++speakToken;
    speechSynthesis.cancel();
    const slow = slowToggle.checked;
    const gap = slow ? 700 : 400;
    const items = [];
    let multi = false;
    for (const word of text.replace(/[!?.,;:]/g, " ").trim().split(/\s+/)) {
      const clean = word.replace(/[^A-Za-zÄÖÜäöüßẞ\-]/g, "");
      if (!clean) continue;
      const parts = syllablesOf(clean).map((p) => p.replace(/-$/, "")).filter(Boolean);
      if (parts.length > 1) multi = true;
      // Later syllables in lower case, so the voice doesn't read them like an abbreviation.
      parts.forEach((p, i) => items.push({ t: i ? p.toLowerCase() : p, pause: i < parts.length - 1 ? gap : gap * 1.6 }));
    }
    markSpeaking(el);
    for (const it of items) {
      await utter(it.t, slow ? 0.55 : 0.8);
      if (token !== speakToken) return;
      await sleep(it.pause);
      if (token !== speakToken) return;
    }
    if (multi) await utter(text, slow ? 0.6 : 0.9); // the whole word at the end
    if (token === speakToken && speakingEl === el) markSpeaking(null);
  }

  if (hasSpeech) {
    loadVoices();
    speechSynthesis.addEventListener("voiceschanged", loadVoices);
    slowToggle.checked = store.get(SLOW_KEY, false);
    voiceSelect.addEventListener("change", () => { store.set(VOICE_KEY, voiceSelect.value); speak("der Hund, die Katze, das Pferd"); });
    slowToggle.addEventListener("change", () => store.set(SLOW_KEY, slowToggle.checked));
    voiceMode.value = store.get(MODE_KEY, "normal") === "syl" ? "syl" : "normal";
    voiceMode.addEventListener("change", () => { store.set(MODE_KEY, voiceMode.value); speak("Schmetterling"); });
  } else {
    $("#voiceBar").hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* Progress (saved per day on this device) and reports                 */
  /* ------------------------------------------------------------------ */

  const progress = (() => {
    const KEY = "artikel.progress";      // { "2026-10-04": { game: {n, c}, cases: {n, c}, sent: {n, c}, opp: {n, c}, exam: {n, c}, ms, mistakes: {label: count} } }
    const KINDS = ["game", "cases", "sent", "opp", "exam"]; // article game, cases practice, sentences, opposites, tests (older days lack the later ones)
    const PROFILE_KEY = "artikel.reportProfile";
    const KEEP_DAYS = 90;
    const MAX_GAP = 60 * 1000;           // gaps longer than a minute don't count as practice time
    let data = store.get(KEY, {});
    let lastActivity = 0;

    const pad = (n) => String(n).padStart(2, "0");
    const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const daysBack = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
    const fmtDate = (key, opts = { weekday: "short", day: "numeric", month: "short" }) =>
      new Date(key + "T12:00:00").toLocaleDateString("de-DE", opts);
    const pctOf = (c, n) => (n ? Math.round((c / n) * 100) : null);
    const kindOf = (d, kind) => (d && d[kind]) || { n: 0, c: 0 };
    const dayN = (d) => KINDS.reduce((t, kind) => t + kindOf(d, kind).n, 0);
    const dayC = (d) => KINDS.reduce((t, kind) => t + kindOf(d, kind).c, 0);

    function prune() {
      const oldest = dayKey(daysBack(KEEP_DAYS));
      for (const k of Object.keys(data)) if (k < oldest) delete data[k];
    }

    const today = () => {
      const k = dayKey();
      return data[k] || (data[k] = { game: { n: 0, c: 0 }, cases: { n: 0, c: 0 }, sent: { n: 0, c: 0 }, opp: { n: 0, c: 0 }, exam: { n: 0, c: 0 }, ms: 0, mistakes: {} });
    };
    // Called for every answer in the article game ("game"), the cases practice ("cases"), the sentences ("sent") and the opposites ("opp").
    function record(kind, ok, mistake) {
      const d = today();
      if (!d[kind]) d[kind] = { n: 0, c: 0 };
      d[kind].n++;
      if (ok) d[kind].c++;
      else if (mistake) d.mistakes[mistake] = (d.mistakes[mistake] || 0) + 1;
      const now = Date.now();
      if (lastActivity) d.ms += Math.min(now - lastActivity, MAX_GAP);
      lastActivity = now;
      prune();
      store.set(KEY, data);
      autoSync.schedule();
    }
    // A finished test ("exam"): all its questions at once, with the time spent on it.
    function recordBatch(kind, n, c, mistakes, ms) {
      const d = today();
      if (!d[kind]) d[kind] = { n: 0, c: 0 };
      d[kind].n += n;
      d[kind].c += c;
      for (const m of mistakes) d.mistakes[m] = (d.mistakes[m] || 0) + 1;
      d.ms += Math.max(0, ms || 0);
      lastActivity = Date.now();
      prune();
      store.set(KEY, data);
      autoSync.schedule();
    }
    // The first answer after a pause counts from when the question was shown.
    const touch = () => { if (!lastActivity || Date.now() - lastActivity > MAX_GAP) lastActivity = Date.now(); };

    function summarize(days) {
      const keys = Array.from({ length: days }, (_, i) => dayKey(daysBack(i)));
      const s = { days: 0, n: 0, c: 0, ms: 0, game: { n: 0, c: 0 }, cases: { n: 0, c: 0 }, sent: { n: 0, c: 0 }, opp: { n: 0, c: 0 }, exam: { n: 0, c: 0 }, mistakes: {}, perDay: [] };
      for (const k of keys) {
        const d = data[k];
        const n = dayN(d);
        s.perDay.push({ k, d, n });
        if (!d || !n) continue;
        s.days++;
        s.n += n; s.c += dayC(d); s.ms += d.ms;
        for (const kind of KINDS) { s[kind].n += kindOf(d, kind).n; s[kind].c += kindOf(d, kind).c; }
        for (const [m, cnt] of Object.entries(d.mistakes)) s.mistakes[m] = (s.mistakes[m] || 0) + cnt;
      }
      s.top = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 8);
      return s;
    }

    function streakDays() {
      let n = 0;
      for (let i = data[dayKey()] ? 0 : 1; ; i++) {
        const d = data[dayKey(daysBack(i))];
        if (dayN(d) > 0) n++; else break;
      }
      return n;
    }

    const minutes = (ms) => Math.max(ms ? 1 : 0, Math.round(ms / 60000));

    // ---------- UI ----------
    const el = {
      summary: $("#progSummary"), days: $("#progDays"), mistakes: $("#progMistakes"), report: $("#progReport"),
      range: $("#progRange"), name: $("#progName"), email: $("#progEmail"),
    };
    const profile = store.get(PROFILE_KEY, { name: "Anshi", email: "" });
    el.name.value = profile.name || "";
    el.email.value = profile.email || "";
    const saveProfile = () => store.set(PROFILE_KEY, { name: el.name.value.trim(), email: el.email.value.trim() });

    function reportText() {
      const days = Number(el.range.value);
      const s = summarize(days);
      const name = el.name.value.trim() || "Mein Kind";
      const period = days === 1 ? fmtDate(dayKey(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : `${fmtDate(dayKey(daysBack(days - 1)), { day: "numeric", month: "long" })} – ${fmtDate(dayKey(), { day: "numeric", month: "long", year: "numeric" })}`;
      const subject = `${name} – Deutsch-Bericht · German report – ${period}`;
      const L = [`${name} – Deutsch-Bericht für ${period}`, ""];
      if (!s.n) {
        L.push(days === 1 ? "Heute noch nicht geübt. · No practice yet today." : "In diesem Zeitraum nicht geübt. · No practice in this period.");
      } else {
        if (days > 1) L.push(`Übungstage · days practised: ${s.days} von ${days}`);
        const m = minutes(s.ms);
        L.push(`Geübt · practised: ${s.n} Wörter/Sätze in ${m} ${m === 1 ? "Minute" : "Minuten"}`);
        L.push(`Richtig · correct: ${s.c} von ${s.n} (${pctOf(s.c, s.n)} %)`);
        if (s.game.n) L.push(`  • Artikel-Spiel · article game: ${s.game.n} Wörter, ${pctOf(s.game.c, s.game.n)} % richtig`);
        if (s.cases.n) L.push(`  • Fälle · cases: ${s.cases.n} Sätze, ${pctOf(s.cases.c, s.cases.n)} % richtig`);
        if (s.sent.n) L.push(`  • Lückensätze · sentences: ${s.sent.n} Sätze, ${pctOf(s.sent.c, s.sent.n)} % richtig`);
        if (s.opp.n) L.push(`  • Gegensätze · opposites: ${s.opp.n} Wörter, ${pctOf(s.opp.c, s.opp.n)} % richtig`);
        if (s.exam.n) L.push(`  • Proben · tests: ${s.exam.n} Aufgaben, ${pctOf(s.exam.c, s.exam.n)} % richtig`);
        const since = daysBack(days - 1).setHours(0, 0, 0, 0);
        const tests = store.get(EXAM_HISTORY_KEY, []).filter((h) => h.d >= since);
        if (tests.length) {
          L.push("", "Proben · tests:");
          for (const h of tests) L.push(`  • ${fmtDate(dayKey(new Date(h.d)))}: Klasse ${h.k}, ${h.p} von ${h.m} Punkten, Note ${h.note}`);
        }
        if (s.top.length) L.push("", "Häufigste Fehler · most frequent mistakes:", ...s.top.slice(0, 6).map(([m, c]) => `  • ${m}${c > 1 ? ` (${c}×)` : ""}`));
        if (days > 1) {
          L.push("", "Pro Tag · per day:");
          for (const p of s.perDay.slice().reverse()) if (p.n) {
            const c = dayC(p.d);
            L.push(`  ${fmtDate(p.k)}: ${p.n} geübt, ${pctOf(c, p.n)} %, ${minutes(p.d.ms)} Min.`);
          }
        }
      }
      const st = streakDays();
      if (st > 1) L.push("", `🔥 ${st} Tage in Folge geübt · ${st} days in a row`);
      L.push("", "— Anshi German Learning App");
      return { subject, body: L.join("\n") };
    }


    // ---------- automatic daily email (Google Apps Script in the parent's account) ----------
    const autoSync = (() => {
      const AKEY = "artikel.autoReport"; // { url, key, synced: {date: signature}, last }
      let cfg = store.get(AKEY, { url: "", key: "", synced: {}, last: 0 });
      let timer = null;
      const valid = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
      const save = () => store.set(AKEY, cfg);
      const sig = (d) => JSON.stringify(d);

      function dirtyDays() {
        const out = [];
        for (let i = 0; i < 14; i++) {
          const k = dayKey(daysBack(i)), d = data[k];
          if (d && sig(d) !== cfg.synced[k]) out.push({ date: k, game: d.game, cases: d.cases, sent: kindOf(d, "sent"), opp: kindOf(d, "opp"), exam: kindOf(d, "exam"), ms: d.ms, mistakes: d.mistakes });
        }
        return out;
      }
      function payload(days, test) {
        return JSON.stringify({ secret: cfg.key, name: (el.name.value || "").trim(), days, test: !!test });
      }
      function markSynced(days) {
        for (const d of days) cfg.synced[d.date] = sig(data[d.date]);
        cfg.last = Date.now();
        save();
        status();
      }
      // Fire-and-forget: Apps Script doesn't allow reading the reply from another site, so we can't confirm it.
      async function send(test = false) {
        if (!cfg.url || !cfg.key) return false;
        const days = dirtyDays();
        if (!days.length && !test) return true;
        if (!navigator.onLine) { status("offline"); return false; }
        try {
          await fetch(cfg.url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: payload(days, test) });
          markSynced(days);
          return true;
        } catch (err) {
          status("offline");
          return false;
        }
      }
      // When the app is closed or put away, a beacon still gets the data out.
      function flushOnHide() {
        if (!cfg.url || !cfg.key || !navigator.sendBeacon) return;
        const days = dirtyDays();
        if (days.length && navigator.sendBeacon(cfg.url, new Blob([payload(days, false)], { type: "text/plain" }))) markSynced(days);
      }
      function status(state) {
        const node = $("#autoStatus");
        if (!node) return;
        if (!cfg.url) { node.textContent = "Nicht eingerichtet. · Not set up."; return; }
        const last = cfg.last ? new Date(cfg.last).toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–";
        node.textContent = (state === "offline" ? "📴 Offline – wird später gesendet. · Offline – will be sent later. " : "✅ Eingeschaltet · On. ") +
          `Zuletzt übertragen · last sent: ${last}`;
      }
      const schedule = () => { clearTimeout(timer); timer = setTimeout(() => send(), 4000); };

      // UI
      const url = $("#autoUrl"), key = $("#autoKey");
      url.value = cfg.url; key.value = cfg.key;
      $("#autoSave").addEventListener("click", async () => {
        const u = url.value.trim(), k = key.value.trim();
        if (!valid(u)) { toast("Bitte die Web-App-Adresse prüfen (…/exec). · Please check the web app URL.", 5000); return; }
        if (!k) { toast("Bitte den Schlüssel eingeben. · Please enter the key.", 4000); return; }
        if (u !== cfg.url || k !== cfg.key) cfg = { url: u, key: k, synced: {}, last: 0 }; // new script: send everything again
        save();
        const ok = await send(true);
        toast(ok ? "Gesendet – in etwa einer Minute kommt eine Test-E-Mail. · Sent – a test email should arrive within a minute. 📧"
                 : "Gerade offline – bitte später erneut versuchen. · Offline right now – please try again later.", 6000);
      });
      $("#autoOff").addEventListener("click", () => {
        cfg = { url: "", key: "", synced: {}, last: 0 }; save(); url.value = ""; key.value = ""; status();
        toast("Automatische E-Mail ausgeschaltet. · Automatic email turned off.");
      });
      $("#autoCopyScript").addEventListener("click", async () => {
        try {
          const code = await (await fetch("scripts/auto-email/Code.gs", { cache: "no-store" })).text();
          await navigator.clipboard.writeText(code);
          toast("Skript kopiert – jetzt in script.google.com einfügen. · Script copied – paste it into script.google.com.", 5000);
        } catch (err) {
          window.open("https://github.com/AnjaneyaReddyKovvuri/learn-german/blob/main/scripts/auto-email/Code.gs", "_blank", "noopener");
        }
      });
      window.addEventListener("online", () => send());
      document.addEventListener("visibilitychange", () => { if (document.hidden) flushOnHide(); });
      window.addEventListener("pagehide", flushOnHide);
      setTimeout(() => send(), 3000); // anything left from last time
      status();
      return { schedule, status };
    })();

    function render() {
      const today = summarize(1), week = summarize(7);
      const card = (big, label, cls = "") => `<div class="score"><span class="${cls}">${big}</span><small>${label}</small></div>`;
      const tp = pctOf(today.c, today.n);
      const wp = pctOf(week.c, week.n);
      const cls = (p) => (p == null ? "pct" : p >= 80 ? "pct good" : p >= 50 ? "pct ok" : "pct low");
      el.summary.innerHTML = `<div class="scoreboard prog-cards">
        ${card(today.n, "heute geübt · practised today")}
        ${card(tp == null ? "–" : tp + " %", "heute richtig · correct today", cls(tp))}
        ${card(minutes(today.ms) + " min", "heute · today")}
        ${card(week.n, "letzte 7 Tage · last 7 days")}
        ${card(wp == null ? "–" : wp + " %", "7 Tage richtig · correct", cls(wp))}
        ${card("🔥 " + streakDays(), "Tage in Folge · days in a row")}
      </div>`;
      el.days.innerHTML = `<tr><th>Tag · day</th><th>Geübt · practised</th><th>Richtig · correct</th><th>Spiel · game</th><th>Fälle · cases</th><th>Sätze · sentences</th><th>Gegensätze · opposites</th><th>Proben · tests</th><th>Minuten</th></tr>` +
        summarize(14).perDay.map(({ k, d, n }) => {
          if (!n) return `<tr class="muted"><td>${esc(fmtDate(k))}</td><td colspan="8">–</td></tr>`;
          const c = dayC(d), p = pctOf(c, n);
          const part = (x) => (x.n ? `${x.n} · ${pctOf(x.c, x.n)} %` : "–");
          return `<tr><td>${esc(fmtDate(k))}</td><td>${n}</td><td class="${cls(p)}">${p} %</td><td>${part(d.game)}</td><td>${part(d.cases)}</td><td>${part(kindOf(d, "sent"))}</td><td>${part(kindOf(d, "opp"))}</td><td>${part(kindOf(d, "exam"))}</td><td>${minutes(d.ms)}</td></tr>`;
        }).join("");
      el.mistakes.innerHTML = week.top.length
        ? `<div class="contractions">${week.top.map(([m, c]) => `<span data-say="${esc(m.replace(/ \(.*\)$/, ""))}" class="sayable">${esc(m)} <b>${c}×</b></span>`).join("")}</div>`
        : `<p class="muted">Noch keine Fehler in den letzten 7 Tagen. · No mistakes in the last 7 days. 🎉</p>`;
      el.report.textContent = reportText().body;
      autoSync.status();
    }

    el.range.addEventListener("change", render);
    [el.name, el.email].forEach((x) => x.addEventListener("input", () => { saveProfile(); el.report.textContent = reportText().body; }));
    el.mistakes.addEventListener("click", (ev) => { const s = ev.target.closest("[data-say]"); if (s) speak(s.dataset.say, s); });
    $("#progShare").addEventListener("click", async () => {
      const { subject, body } = reportText();
      if (navigator.share) {
        try { await navigator.share({ title: subject, text: body }); } catch { /* cancelled */ }
      } else {
        $("#progMail").click();
      }
    });
    $("#progMail").addEventListener("click", () => {
      const { subject, body } = reportText();
      const to = encodeURIComponent(el.email.value.trim());
      location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
    $("#progCopy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(reportText().body); toast("Bericht kopiert · Report copied 📋"); }
      catch { toast("Kopieren nicht möglich · Copy not available"); }
    });
    $("#progReset").addEventListener("click", () => {
      if (!confirm("Wirklich den gesamten Fortschritt auf diesem Gerät löschen? · Really delete all progress on this device?")) return;
      data = {}; store.set(KEY, data); render();
    });

    return { record, recordBatch, touch, render };
  })();

  /* ------------------------------------------------------------------ */
  /* Tabs                                                                */
  /* ------------------------------------------------------------------ */

  function showTab(name) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    $$(".panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
    if (name !== "game") game.pause();
    if (name === "cursive") renderCursive();
    if (name === "progress") progress.render();
    if (name === "sentences") sentences.show();
    if (name === "opposites") opposites.show();
    if (name === "exam") exam.show();
  }
  $$(".tab").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));

  /* ------------------------------------------------------------------ */
  /* Game                                                                */
  /* ------------------------------------------------------------------ */

  const game = (() => {
    const el = {
      level: $("#gameLevel"), category: $("#gameCategory"), seconds: $("#gameSeconds"), hint: $("#gameHint"),
      auto: $("#gameAuto"), mistakesOnly: $("#gameMistakes"), autoSpeak: $("#gameAutoSpeak"),
      card: $("#gameCard"), verdict: $("#gameVerdict"), cat: $("#gameCat"), article: $("#gameArticle"), word: $("#gameWord"),
      hintText: $("#gameHintText"), pic: $("#gamePic"), pics: $("#gamePics"), bar: $("#timerBar"), feedback: $("#gameFeedback"),
      start: $("#gameStart"), next: $("#gameNext"), speakBtn: $("#gameSpeak"),
      answers: $$(".ans"),
      correct: $("#scCorrect"), wrong: $("#scWrong"), streak: $("#scStreak"), best: $("#scBest"),
    };

    const stats = { correct: 0, wrong: 0, streak: 0, best: store.get(BEST_KEY, 0) };
    let mistakes = store.get(MISTAKES_KEY, {}); // "der Hund" -> miss count
    let current = null;
    let answered = true;
    let timeoutId = null;
    let advanceId = null;
    let running = false;
    let paused = false;
    let timerEnd = 0;        // when the current question's time runs out (ms timestamp)
    let remainingMs = 0;     // time left when paused
    let pausedFeedback = null;
    const pauseBtn = $("#gamePause");

    const settings = store.get(SETTINGS_KEY, {});
    // Only restore a saved time that is still offered (older versions had 3/8/12 s).
    if ([...el.seconds.options].some((o) => o.value === String(settings.seconds))) el.seconds.value = settings.seconds;
    el.hint.checked = settings.showEnglish !== false; // on by default
    el.auto.checked = settings.auto !== false;
    el.pics.checked = settings.pics !== false;
    // Default category: the pinned one (Grundschule), unless the child picked another one before.
    let wantedCategory = settings.category ?? ((window.NOUN_DATA || []).find((b) => b.pinned) || {}).category ?? "";
    el.autoSpeak.checked = settings.autoSpeak !== false;

    function saveSettings() {
      setNounLevel(el.level.value);
      store.set(SETTINGS_KEY, { category: el.category.value, seconds: el.seconds.value, showEnglish: el.hint.checked, auto: el.auto.checked, pics: el.pics.checked, autoSpeak: el.autoSpeak.checked });
    }
    [el.seconds, el.hint, el.auto, el.pics, el.autoSpeak].forEach((x) => x.addEventListener("change", () => {
      saveSettings();
      if (x === el.hint && current) renderHint();
      if (x === el.pics) renderPic();
    }));

    function renderPic() {
      el.pic.innerHTML = current && el.pics.checked ? picHtml(pictureOf(current), "pic") : "";
    }

    function fillLevels() {
      const prev = nounLevel;
      el.level.innerHTML = `<option value="">🌈 Alle Stufen · All levels</option>` +
        LV.levels.map((l) => `<option value="${l.id}">${l.icon} ${esc(l.de)} · ${esc(l.en)} (${levelWords(l.id).length})</option>`).join("");
      el.level.value = levelById.has(prev) ? prev : "";
    }

    // Without a level: the 35 categories. With a level: that level's theme worlds ("t:<id>").
    function fillCategories() {
      fillLevels();
      const prev = el.category.value || wantedCategory;
      const lv = el.level.value;
      if (lv) {
        el.category.innerHTML = `<option value="">🌈 Alle Themen · All topics (${levelWords(lv).length})</option>` +
          LV.themes.map((t) => [t, levelWords(lv, t.id).length]).filter(([, n]) => n)
            .map(([t, n]) => `<option value="t:${t.id}">${t.icon} ${esc(t.de)} · ${esc(t.en)} (${n})</option>`).join("");
      } else {
        el.category.innerHTML = `<option value="">🌈 Alle Kategorien · All (${gameWords.length})</option>` +
          categories.map((c) => {
            const n = allEntries.filter((e) => e.category === c.name).length;
            return `<option value="${esc(c.name)}">${c.icon} ${esc(c.name)} (${n})</option>`;
          }).join("");
      }
      if (prev && [...el.category.options].some((o) => o.value === prev)) el.category.value = prev;
      wantedCategory = "";
    }

    function updateScore() {
      el.correct.textContent = stats.correct;
      el.wrong.textContent = stats.wrong;
      el.streak.textContent = stats.streak;
      el.best.textContent = stats.best;
      showPct($("#scPct"), stats.correct, stats.wrong);
    }

    function pool() {
      const cat = el.category.value;
      const lv = el.level.value;
      let words = lv ? levelWords(lv, cat.startsWith("t:") ? cat.slice(2) : "")
        : cat ? allEntries.filter((e) => e.category === cat) : gameWords;
      if (el.mistakesOnly.checked) {
        const onlyMistakes = words.filter((w) => mistakes[keyOf(w)] > 0);
        if (onlyMistakes.length) return onlyMistakes;
        toast("Super! Keine Fehler mehr – weiter mit allen Wörtern. · No mistakes left – continuing with all words. 🎉", 4000);
        el.mistakesOnly.checked = false;
      }
      return words;
    }

    function pick(words) {
      // Now and then bring back a word that was answered wrong before.
      const missed = words.filter((w) => mistakes[keyOf(w)] > 0 && w !== current);
      if (missed.length && Math.random() < 0.25) return missed[Math.floor(Math.random() * missed.length)];
      if (words.length === 1) return words[0];
      let w;
      do { w = words[Math.floor(Math.random() * words.length)]; } while (w === current);
      return w;
    }

    function renderHint() {
      if (!current) return;
      // Words like "See" (der See / die See) need their meaning to be answerable.
      const ambiguous = hasSeveralArticles(current.noun);
      const show = (el.hint.checked || ambiguous || answered) && current.english;
      el.hintText.textContent = show ? `(${current.english})` : "";
      if (ambiguous && !answered) el.hintText.textContent += " – Achtung: Artikel hängt von der Bedeutung ab! · The article depends on the meaning!";
    }

    function clearTimers() {
      clearTimeout(timeoutId);
      clearTimeout(advanceId);
    }

    // Run the timer bar from `fromScale` (1 = full) down to 0 over `ms`.
    function startTimer(ms = Number(el.seconds.value) * 1000, fromScale = 1) {
      el.bar.style.transition = "none";
      el.bar.style.transform = `scaleX(${fromScale})`;
      void el.bar.offsetWidth; // restart the transition
      el.bar.style.transition = `transform ${ms / 1000}s linear`;
      el.bar.style.transform = "scaleX(0)";
      timerEnd = Date.now() + ms;
      timeoutId = setTimeout(() => finish(null), ms);
    }

    function stopTimerBar() {
      const t = getComputedStyle(el.bar).transform;
      el.bar.style.transition = "none";
      el.bar.style.transform = t === "none" ? "scaleX(1)" : t;
    }

    function next() {
      clearTimers();
      progress.touch();
      if (paused) clearPauseState();
      const words = pool();
      if (!words.length) { toast("Keine Wörter in dieser Kategorie. · No words in this category."); return; }
      running = true;
      current = pick(words);
      answered = false;
      el.card.className = "game-card card";
      const theme = el.category.value.startsWith("t:") ? themeById.get(el.category.value.slice(2)) : null;
      el.cat.textContent = el.level.value
        ? `${levelLabel(el.level.value)} · ${theme ? `${theme.icon} ${theme.de}` : `${iconOf(current.category)} ${current.category}`}`
        : `${iconOf(current.category)} ${current.category}`;
      el.article.textContent = "?";
      el.article.className = "game-article";
      el.word.innerHTML = sylHtml(current.noun);
      el.verdict.textContent = "";
      el.verdict.className = "verdict";
      el.feedback.textContent = "Welcher Artikel passt? · Which article fits?";
      el.feedback.style.color = "";
      el.answers.forEach((b) => { b.disabled = false; b.classList.remove("correct", "wrong"); });
      el.start.hidden = true;
      el.next.hidden = true;
      pauseBtn.hidden = false;
      renderHint();
      renderPic();
      startTimer();
    }

    function finish(choice) {
      if (answered || paused) return;
      answered = true;
      clearTimers();
      stopTimerBar();
      const art = current.article;
      const ok = choice === art;
      const k = keyOf(current);

      if (ok) {
        stats.correct++; stats.streak++;
        if (mistakes[k]) { mistakes[k]--; if (!mistakes[k]) delete mistakes[k]; }
        if (stats.streak > stats.best) { stats.best = stats.streak; store.set(BEST_KEY, stats.best); }
      } else {
        stats.wrong++; stats.streak = 0;
        mistakes[k] = (mistakes[k] || 0) + 1;
      }
      store.set(MISTAKES_KEY, mistakes);
      progress.record("game", ok, ok ? null : `${art} ${current.noun}`);
      updateScore();

      el.article.textContent = art;
      el.article.className = `game-article c-${art} reveal`;
      el.card.classList.add(`flash-${art}`);
      const pl = pluralText(current);
      el.hintText.textContent = [current.english ? `(${current.english})` : "", pl ? `Plural: ${pl}` : ""].filter(Boolean).join(" · ");
      el.answers.forEach((b) => {
        b.disabled = true;
        if (b.dataset.art === art) b.classList.add("correct");
        else if (b.dataset.art === choice) b.classList.add("wrong");
      });

      // Big ✓ / ✗ / ⏰ right next to the word; the article in front already shows the right answer.
      el.verdict.textContent = ok ? "✓" : choice ? "✗" : "⏰";
      el.verdict.className = `verdict show ${ok ? "ok" : choice ? "bad" : "time"}`;
      el.verdict.title = ok ? "Richtig · Correct" : choice ? `Falsch – richtig ist „${art}“ · Wrong – it's "${art}"` : "Zeit abgelaufen · Time's up";
      el.feedback.textContent = ok && stats.streak >= 5 && stats.streak % 5 === 0 ? `${stats.streak} richtig in Folge! · ${stats.streak} in a row! 🔥`
        : !ok && !choice ? "⏰ Zeit abgelaufen · Time's up" : "";
      el.feedback.style.color = ok ? "var(--das)" : "var(--muted)";

      el.next.hidden = false;
      if (el.autoSpeak.checked) speak(`${art} ${current.noun}`, el.speakBtn);
      // Leave time to hear the word before moving on.
      if (el.auto.checked) advanceId = setTimeout(next, (ok ? 1800 : 3200) + (el.autoSpeak.checked ? 600 : 0));
    }

    // Pause: freeze the timer (or the auto-advance) and hide the word; resume continues where it stopped.
    function pause() {
      if (!running || paused) return;
      paused = true;
      if (hasSpeech) { speakToken++; speechSynthesis.cancel(); }
      clearTimers();
      if (!answered) {
        remainingMs = Math.max(0, timerEnd - Date.now());
        stopTimerBar();
        el.answers.forEach((b) => { b.disabled = true; });
      }
      pausedFeedback = { text: el.feedback.textContent, color: el.feedback.style.color };
      el.feedback.textContent = "⏸ Pausiert – drücke „Weiter“ · Paused – press Resume";
      el.feedback.style.color = "var(--muted)";
      el.card.classList.add("paused");
      pauseBtn.textContent = "▶ Weiter · Resume";
      pauseBtn.classList.add("primary");
    }

    function clearPauseState() {
      paused = false;
      el.card.classList.remove("paused");
      pauseBtn.textContent = "⏸ Pause";
      pauseBtn.classList.remove("primary");
    }

    function resume() {
      if (!paused) return;
      clearPauseState();
      if (pausedFeedback) { el.feedback.textContent = pausedFeedback.text; el.feedback.style.color = pausedFeedback.color; }
      if (!answered) {
        el.answers.forEach((b) => { b.disabled = false; });
        const m = getComputedStyle(el.bar).transform.match(/matrix\(([^,]+)/);
        startTimer(remainingMs, m ? Number(m[1]) : 1);
      } else if (el.auto.checked) {
        advanceId = setTimeout(next, 1200);
      }
    }
    const togglePause = () => (paused ? resume() : pause());

    function startWith(category, level = "") {
      setNounLevel(level);
      el.category.value = "";
      fillCategories();
      el.category.value = category || "";
      saveSettings();
      showTab("game");
      next();
    }

    el.start.addEventListener("click", next);
    pauseBtn.addEventListener("click", togglePause);
    // Pause automatically when the app goes to the background (other app, screen off).
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    el.next.addEventListener("click", next);
    el.answers.forEach((b) => b.addEventListener("click", () => finish(b.dataset.art)));
    // Before answering only the noun is spoken, so the article isn't given away.
    const sayCurrent = () => {
      if (!current) return;
      speak(answered ? `${current.article} ${current.noun}` : current.noun, el.speakBtn);
    };
    el.speakBtn.addEventListener("click", sayCurrent);
    $("#gameSpeakSyl").addEventListener("click", (ev) => {
      if (!current) return;
      speak(answered ? `${current.article} ${current.noun}` : current.noun, ev.currentTarget, { syllables: true });
    });
    el.word.addEventListener("click", sayCurrent);
    el.category.addEventListener("change", () => { saveSettings(); if (running) next(); });
    el.level.addEventListener("change", () => {
      setNounLevel(el.level.value);
      el.category.value = "";
      fillCategories();
      saveSettings();
      browse.refresh();
      if (running) next();
    });
    el.mistakesOnly.addEventListener("change", () => { if (running) next(); });

    document.addEventListener("keydown", (ev) => {
      if (!$("#tab-game").classList.contains("active")) return;
      if (ev.target.matches(TEXT_INPUT)) return;
      if (ev.key === "p" || ev.key === "P") { if (running) { togglePause(); ev.preventDefault(); } return; }
      if (paused) { if (ev.key === "Enter" || ev.key === " ") { resume(); ev.preventDefault(); } return; }
      if (["1", "2", "3"].includes(ev.key) && !answered) { finish(ARTICLES[Number(ev.key) - 1]); ev.preventDefault(); }
      else if (ev.key === "Enter" || ev.key === " ") {
        if (answered) { next(); ev.preventDefault(); }
      }
    });

    updateScore();
    // The word list changed the level.
    function setLevel(lv) {
      if (el.level.value === lv) return;
      setNounLevel(lv);
      el.category.value = "";
      fillCategories();
      saveSettings();
      if (running) next();
    }

    return { fillCategories, pause, startWith, setLevel };
  })();

  /* ------------------------------------------------------------------ */
  /* Browse                                                              */
  /* ------------------------------------------------------------------ */

  const browse = (() => {
    const el = {
      search: $("#browseSearch"), cats: $("#browseCategories"), list: $("#browseList"),
      title: $("#browseTitle"), count: $("#browseCount"), words: $("#browseWords"),
      back: $("#browseBack"), practice: $("#browsePractice"),
      levels: $("#levelFilter"), levelHint: $("#levelHint"),
    };
    let currentCat = null;   // a category name, or "t:<theme>" / "t:*" (whole level) when a level is chosen
    let articleFilter = "";

    function catCard(key, icon, name, en, words) {
      const n = { der: 0, die: 0, das: 0 };
      words.forEach((w) => n[w.article]++);
      const total = words.length || 1;
      return `<button class="cat-card" data-cat="${esc(key)}">
          <div class="cat-icon">${icon}</div>
          <div class="cat-name">${esc(name)}</div>
          ${en ? `<div class="cat-en">${esc(en)}</div>` : ""}
          <div class="cat-count">${words.length} Wörter · words</div>
          <div class="cat-bar" title="der ${n.der} · die ${n.die} · das ${n.das}">
            <i style="width:${n.der / total * 100}%;background:var(--der)"></i>
            <i style="width:${n.die / total * 100}%;background:var(--die)"></i>
            <i style="width:${n.das / total * 100}%;background:var(--das)"></i>
          </div>
        </button>`;
    }

    function renderLevels() {
      el.levels.innerHTML = LV.levels.map((l) =>
        `<button class="chip${nounLevel === l.id ? " active" : ""}" data-level="${l.id}" title="${esc(l.en)}">${l.icon} ${esc(l.de)} <small>${levelWords(l.id).length}</small></button>`).join("") +
        `<button class="chip${nounLevel ? "" : " active"}" data-level="">🌈 Alle Kategorien <small>all</small></button>`;
      const l = levelById.get(nounLevel);
      el.levelHint.innerHTML = l
        ? `${esc(l.hint || "")}<br><small>${esc(l.hintEn || "")}</small>`
        : "Alle Wörter in 35 Kategorien. <br><small>All words in 35 categories.</small>";
    }

    function renderCategories() {
      renderLevels();
      if (nounLevel) {
        const all = levelWords(nounLevel);
        el.cats.innerHTML = catCard("t:*", "⭐", "Alle Wörter der Stufe", "All words of this level", all) +
          LV.themes.map((t) => [t, levelWords(nounLevel, t.id)]).filter(([, w]) => w.length)
            .map(([t, w]) => catCard(`t:${t.id}`, t.icon, t.de, t.en, w)).join("");
        return;
      }
      el.cats.innerHTML = categories.map((c) =>
        catCard(c.name, c.icon, c.name, "", allEntries.filter((e) => e.category === c.name))).join("");
    }

    function wordCard(e, showCat) {
      const pic = pictureOf(e);
      return `<div class="word a-${e.article}${pic ? " has-pic" : ""}" data-say="${esc(e.article + " " + e.noun)}" title="Klicken zum Vorlesen · Click to hear it">
        ${picHtml(pic, "w-pic")}
        <button class="w-say" title="Anhören · Listen" aria-label="Anhören · Listen">🔊</button>
        <div class="w-main"><span class="w-art c-${e.article}">${e.article}</span> ${sylHtml(e.noun)}${e.custom ? '<span class="badge">neu</span>' : ""}</div>
        ${e.english ? `<div class="w-en">${esc(e.english)}</div>` : ""}
        ${pluralText(e) ? `<div class="w-pl">Pl.: ${pluralOf(e) ? "die " + sylHtml(pluralOf(e)) : esc(pluralText(e))}</div>` : ""}
        ${showCat ? `<div class="w-cat">${iconOf(e.category)} ${esc(e.category)}${levelOf(e) ? ` · ${esc(levelLabel(levelOf(e)))}` : ""}</div>` : ""}
      </div>`;
    }

    function render() {
      const raw = el.search.value.trim();
      const q = raw.toLowerCase();
      if (!q && !currentCat && !articleFilter) {
        el.cats.hidden = el.levels.hidden = el.levelHint.hidden = false;
        el.list.hidden = true;
        return;
      }
      el.cats.hidden = el.levels.hidden = el.levelHint.hidden = true;
      el.list.hidden = false;

      const theme = currentCat && currentCat.startsWith("t:") ? currentCat.slice(2) : null;
      let words = theme ? levelWords(nounLevel, theme === "*" ? "" : theme)
        : currentCat ? allEntries.filter((e) => e.category === currentCat) : uniqueWords;
      if (q) words = words.filter((e) => e.noun.toLowerCase().includes(q) || (e.english || "").toLowerCase().includes(q));
      if (articleFilter) words = words.filter((e) => e.article === articleFilter);

      const parts = [];
      if (theme) {
        const t = themeById.get(theme);
        parts.push(levelLabel(nounLevel));
        if (t) parts.push(`${t.icon} ${t.de}`);
      } else if (currentCat) parts.push(`${iconOf(currentCat)} ${currentCat}`);
      if (q) parts.push(`🔎 „${raw}“`);
      if (!parts.length) parts.push("Alle Wörter · All words");
      if (articleFilter) parts.push(articleFilter);
      el.title.textContent = parts.join(" · ");
      words = words.slice().sort((a, b) => collator.compare(a.noun, b.noun));

      el.count.textContent = `${words.length} Wörter · words`;
      el.practice.hidden = !currentCat;
      el.words.innerHTML = words.length
        ? words.map((e) => wordCard(e, !currentCat)).join("")
        : `<div class="empty">Keine Wörter gefunden. · No words found.</div>`;
    }

    el.cats.addEventListener("click", (ev) => {
      const card = ev.target.closest(".cat-card");
      if (!card) return;
      currentCat = card.dataset.cat;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    el.back.addEventListener("click", () => {
      currentCat = null;
      el.search.value = "";
      articleFilter = "";
      $$("#articleFilter .chip").forEach((c) => c.classList.toggle("active", c.dataset.art === ""));
      render();
    });
    el.search.addEventListener("input", render);
    el.words.addEventListener("click", (ev) => {
      const w = ev.target.closest(".word");
      if (w) speak(w.dataset.say, w);
    });
    el.practice.addEventListener("click", () => {
      if (currentCat && currentCat.startsWith("t:")) game.startWith(currentCat === "t:*" ? "" : currentCat, nounLevel);
      else game.startWith(currentCat);
    });
    el.levels.addEventListener("click", (ev) => {
      const chip = ev.target.closest(".chip");
      if (!chip) return;
      game.setLevel(chip.dataset.level);
      setNounLevel(chip.dataset.level);
      currentCat = null;
      renderCategories();
      render();
    });
    $$("#articleFilter .chip").forEach((chip) => chip.addEventListener("click", () => {
      articleFilter = chip.dataset.art;
      $$("#articleFilter .chip").forEach((c) => c.classList.toggle("active", c === chip));
      render();
    }));

    return { refresh() { renderCategories(); render(); } };
  })();

  /* ------------------------------------------------------------------ */
  /* Verbs                                                               */
  /* ------------------------------------------------------------------ */

  const PERSONS = ["ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"];
  const REFLEXIVE = ["mich", "dich", "sich", "uns", "euch", "sich"];
  const AUX = {
    haben: { pres: ["habe", "hast", "hat", "haben", "habt", "haben"], past: ["hatte", "hattest", "hatte", "hatten", "hattet", "hatten"] },
    sein: { pres: ["bin", "bist", "ist", "sind", "seid", "sind"], past: ["war", "warst", "war", "waren", "wart", "waren"] },
  };
  const WERDEN = ["werde", "wirst", "wird", "werden", "werdet", "werden"];
  const WUERDE = ["würde", "würdest", "würde", "würden", "würdet", "würden"];
  const MODALS = new Set(["können", "dürfen", "müssen", "sollen", "wollen", "mögen"]);

  // Stem of an infinitive: sammeln → sammel, gehen → geh, tun → tu.
  const verbStem = (inf) =>
    /e[lr]n$/.test(inf) || /[^e]ien$/.test(inf) ? inf.slice(0, -1) : inf.replace(/e?n$/, ""); // knien → knie
  // Stems like arbeit-, find-, atm-, rechn- take an extra "e": ihr arbeitet, er atmet.
  const needsE = (stem) => /[dt]$/.test(stem) || /(chn|[^aeiouäöülrhmn][mn])$/.test(stem);

  function conjugate(row) {
    const [infFull, en, ich, du, er, prat, p2, k2, impSg, auxName] = row;
    const reflexive = infFull.startsWith("sich ");
    const inf = infFull.replace(/^sich /, "");
    const impersonal = ich === "—";
    // Separable verbs are stored as "stehe auf" – the prefix is the last word.
    const prefix = er.includes(" ") ? er.split(" ").pop() : "";
    const strip = (f) => (prefix && f.endsWith(" " + prefix) ? f.slice(0, -prefix.length - 1) : f);
    const mainInf = prefix && inf.startsWith(prefix) ? inf.slice(prefix.length) : inf;
    const stem = verbStem(mainInf);
    const pm = strip(prat);
    const km = strip(k2);
    const isSein = inf === "sein";

    // Build "stelle mich vor" from main form, person index and prefix.
    const form = (main, i) => [main, reflexive ? REFLEXIVE[i] : "", prefix].filter(Boolean).join(" ");
    const compound = (aux, i, tail) => [aux, reflexive ? REFLEXIVE[i] : "", tail].filter(Boolean).join(" ");

    const ihr = isSein ? "seid" : stem + (needsE(stem) ? "et" : "t");
    const presMain = isSein
      ? ["bin", "bist", "ist", "sind", "seid", "sind"]
      : [strip(ich), strip(du), strip(er), mainInf, ihr, mainInf];

    let pratMain;
    if (/te$/.test(pm)) pratMain = [pm, pm + "st", pm, pm + "n", pm + "t", pm + "n"];
    else if (/e$/.test(pm)) pratMain = [pm, pm + "st", pm, pm + "n", pm + "t", pm + "n"];
    else if (/[dt]$/.test(pm)) pratMain = [pm, pm + "est", pm, pm + "en", pm + "et", pm + "en"];
    else if (/[sßzx]$/.test(pm)) pratMain = [pm, pm + "est", pm, pm + "en", pm + "t", pm + "en"];
    else pratMain = [pm, pm + "st", pm, pm + "en", pm + "t", pm + "en"];

    const k2Main = /e$/.test(km) ? [km, km + "st", km, km + "n", km + "t", km + "n"] : null;
    const aux = AUX[auxName] || AUX.haben;

    // Irregular = not stem+te in the past, or a vowel change in du/er.
    const weakPast = pm === stem + "te" || pm === stem + "ete";
    const regDu = stem + (needsE(stem) ? "est" : /[sßzx]$/.test(stem) ? "t" : "st");
    const regEr = stem + (needsE(stem) ? "et" : "t");
    const regIch = /eln$/.test(mainInf) ? strip(ich) : stem.endsWith("e") ? stem : stem + "e"; // "ich sammle", "ich knie" are regular
    const irrPres = [strip(ich) !== regIch, strip(du) !== regDu, strip(er) !== regEr, false, false, false]
      .map((x) => !impersonal && (x || isSein));
    const irregular = isSein || !weakPast || irrPres.some(Boolean);

    const persons = impersonal ? [2] : [0, 1, 2, 3, 4, 5];
    const rows = (fn, irr = []) => persons.map((i) => ({ p: impersonal ? "es" : PERSONS[i], f: fn(i), irr: !!irr[i] }));

    const tables = [
      { name: "Präsens", en: "present", rows: rows((i) => form(presMain[i], i), irrPres) },
      { name: "Präteritum", en: "simple past", rows: rows((i) => form(pratMain[i], i), weakPast ? [] : [1, 1, 1, 1, 1, 1]) },
      { name: "Perfekt", en: "present perfect", rows: rows((i) => compound(aux.pres[i], i, p2)) },
      { name: "Plusquamperfekt", en: "past perfect", rows: rows((i) => compound(aux.past[i], i, p2)) },
      { name: "Futur I", en: "future", rows: rows((i) => compound(WERDEN[i], i, inf)) },
    ];
    if (k2Main && km !== pm) tables.push({ name: "Konjunktiv II", en: "subjunctive", rows: rows((i) => form(k2Main[i], i), [1, 1, 1, 1, 1, 1]) });
    tables.push({ name: "würde + Infinitiv", en: "would …", rows: rows((i) => compound(WUERDE[i], i, inf)) });

    if (!impersonal && impSg !== "—" && !MODALS.has(inf)) {
      const sie = isSein ? "seien" : mainInf;
      // "red!" → "rede!", "verabschied dich!" → "verabschiede dich!" (no change for "tritt!", "lies!")
      const impMain = strip(impSg) === stem && needsE(stem) ? stem + "e" : strip(impSg);
      tables.push({
        name: "Imperativ", en: "commands", imperative: true,
        rows: [
          { p: "(du)", f: [impMain, reflexive ? "dich" : "", prefix].filter(Boolean).join(" ") + "!" },
          { p: "(ihr)", f: [presMain[4], reflexive ? "euch" : "", prefix].filter(Boolean).join(" ") + "!" },
          { p: "(Sie)", f: [sie, "Sie", reflexive ? "sich" : "", prefix].filter(Boolean).join(" ") + "!" },
        ],
      });
    }

    const tags = [];
    if (irregular) tags.push(["irregular", "⚡ unregelmäßig · irregular"]);
    if (prefix) tags.push(["separable", `✂️ trennbar (${prefix}-) · separable`]);
    if (reflexive) tags.push(["reflexive", "🪞 reflexiv · reflexive"]);
    if (MODALS.has(inf)) tags.push(["modal", "🔑 Modalverb · modal"]);
    if (auxName === "sein") tags.push(["sein", "🚶 Perfekt mit „sein“"]);
    if (impersonal) tags.push(["impersonal", "☁️ nur „es“ · impersonal"]);

    const parts = impersonal
      ? `es ${er} – es ${prat} – es ${aux.pres[2]} ${p2}`
      : `${infFull} – er ${form(presMain[2], 2)} – er ${form(pratMain[2], 2)} – er ${compound(aux.pres[2], 2, p2)}`;
    return { inf: infFull, en, tables, tags, parts, reflexive };
  }

  const verbs = (() => {
    const data = (window.VERB_DATA || []).map((row, i) => {
      const c = conjugate(row);
      const ex = (window.EXAMPLES || {})["v:" + c.inf];
      return { row, rank: i + 1, inf: c.inf, en: c.en, ex: ex && ex[0], tags: new Set(c.tags.map((t) => t[0])), tagLabels: c.tags };
    });
    const el = {
      search: $("#verbSearch"), list: $("#verbList"), count: $("#verbCount"),
      dialog: $("#verbDialog"), inf: $("#vdInf"), en: $("#vdEn"), tags: $("#vdTags"), parts: $("#vdParts"), ex: $("#vdEx"),
      tables: $("#vdTables"), prev: $("#vdPrev"), next: $("#vdNext"), speakBtn: $("#vdSpeak"), close: $("#vdClose"),
    };
    let rankFilter = 0;
    const tagFilter = new Set();
    let visible = [];
    let current = null;

    const RANK_BANDS = { 100: [1, 100], 200: [101, 200], 300: [201, 300], 500: [301, 500], 1000: [501, 1000], 9999: [1001, Infinity] };

    function render() {
      const q = el.search.value.trim().toLowerCase();
      visible = data.filter((v) => {
        if (rankFilter) { const [a, b] = RANK_BANDS[rankFilter]; if (v.rank < a || v.rank > b) return false; }
        for (const t of tagFilter) if (!v.tags.has(t)) return false;
        // English matches at word starts, so "to go" doesn't find "to govern".
        return !q || v.inf.toLowerCase().includes(q) || enMatch(v.en.toLowerCase(), q);
      });
      el.count.textContent = `${visible.length} Verben · verbs (sortiert nach Häufigkeit · sorted by frequency)`;
      el.list.innerHTML = visible.length ? visible.map((v, i) => `
        <div class="word verb" data-i="${i}" title="Konjugation anzeigen · Show conjugation">
          <button class="w-say" data-say="${esc(v.inf)}" title="Anhören · Listen" aria-label="Anhören · Listen">🔊</button>
          <div class="v-inf"><span class="v-rank">#${v.rank}</span>${esc(v.inf)}</div>
          <div class="w-en">${esc(v.en)}</div>
          ${v.ex ? `<div class="v-ex" data-say="${esc(v.ex[0])}" title="Beispiel anhören · Listen to the example">
            <div class="v-ex-de">${esc(v.ex[0])}</div><div class="v-ex-en">${esc(v.ex[1])}</div></div>` : ""}
          <div class="v-tags">${v.tagLabels.map((t) => t[1].split(" ")[0]).join(" ")}</div>
        </div>`).join("") : `<div class="empty">Keine Verben gefunden. · No verbs found.</div>`;
    }

    function open(i) {
      current = i;
      const v = visible[i];
      const c = conjugate(v.row);
      el.inf.innerHTML = sylHtml(c.inf);
      el.en.textContent = `#${v.rank} · ${c.en}`;
      el.tags.innerHTML = c.tags.map((t) => `<span class="tag">${esc(t[1])}</span>`).join("");
      el.parts.innerHTML = `Stammformen · principal parts: <b>${esc(c.parts)}</b>`;
      el.ex.innerHTML = v.ex ? `<div class="ex-de" data-say="${esc(v.ex[0])}" title="Anhören · Listen">🔊 ${esc(v.ex[0])}</div>
        <div class="ex-en">${esc(v.ex[1])}</div>` : "";
      el.tables.innerHTML = c.tables.map((t) => `
        <div class="conj">
          <h3>${esc(t.name)} <small>· ${esc(t.en)}</small></h3>
          <table>${t.rows.map((r) => {
            const say = t.imperative ? r.f.replace(/!$/, "") : `${r.p.split("/")[0]} ${r.f}`;
            return `<tr data-say="${esc(say)}"><td class="pr">${esc(r.p)}</td><td class="${r.irr ? "irr" : ""}">${esc(r.f)}</td></tr>`;
          }).join("")}</table>
        </div>`).join("");
      el.prev.disabled = i <= 0;
      el.next.disabled = i >= visible.length - 1;
      if (!el.dialog.open) el.dialog.showModal();
      el.tables.scrollTop = 0;
    }

    el.list.addEventListener("click", (ev) => {
      const say = ev.target.closest(".w-say");
      if (say) { speak(say.dataset.say, say.closest(".verb")); return; }
      const ex = ev.target.closest(".v-ex");
      if (ex) { speak(ex.dataset.say, ex, { sentence: true }); return; }
      const card = ev.target.closest(".verb");
      if (card) open(Number(card.dataset.i));
    });
    el.ex.addEventListener("click", (ev) => {
      const d = ev.target.closest(".ex-de");
      if (d) speak(d.dataset.say, d, { sentence: true });
    });
    el.tables.addEventListener("click", (ev) => {
      const tr = ev.target.closest("tr[data-say]");
      if (tr) speak(tr.dataset.say, tr);
    });
    el.prev.addEventListener("click", () => current > 0 && open(current - 1));
    el.next.addEventListener("click", () => current < visible.length - 1 && open(current + 1));
    el.speakBtn.addEventListener("click", () => current != null && speak(visible[current].inf, el.speakBtn));
    $("#vdSpeakSyl").addEventListener("click", (ev) => current != null && speak(visible[current].inf, ev.currentTarget, { syllables: true }));
    el.inf.addEventListener("click", () => current != null && speak(visible[current].inf, el.inf));
    el.close.addEventListener("click", () => el.dialog.close());
    // Opened from the dictionary: navigate the full list, restore the filtered list afterwards.
    let openedExternally = false;
    function openByInf(inf) {
      const i = data.findIndex((v) => v.inf === inf);
      if (i < 0) return;
      visible = data;
      openedExternally = true;
      open(i);
    }
    el.dialog.addEventListener("close", () => { if (openedExternally) { openedExternally = false; render(); } });
    el.dialog.addEventListener("click", (ev) => { if (ev.target === el.dialog) el.dialog.close(); }); // backdrop
    el.dialog.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft") el.prev.click();
      if (ev.key === "ArrowRight") el.next.click();
    });
    el.search.addEventListener("input", render);
    $$("#verbRank .chip").forEach((chip) => chip.addEventListener("click", () => {
      rankFilter = Number(chip.dataset.rank) || 0;
      $$("#verbRank .chip").forEach((c) => c.classList.toggle("active", c === chip));
      render();
    }));
    $$("#verbTags .chip").forEach((chip) => chip.addEventListener("click", () => {
      const t = chip.dataset.tag;
      if (tagFilter.has(t)) tagFilter.delete(t); else tagFilter.add(t);
      chip.classList.toggle("active", tagFilter.has(t));
      render();
    }));

    render();
    return { data, conjugate, openByInf };
  })();
  window.__verbs = verbs; // handy for debugging in the console

  /* ------------------------------------------------------------------ */
  /* Dictionary                                                          */
  /* ------------------------------------------------------------------ */

  const WORD_TYPES = {
    pron: "Pronomen · pronoun", art: "Artikel · article", det: "Begleiter · determiner", prep: "Präposition · preposition",
    conj: "Konjunktion · conjunction", adv: "Adverb · adverb", intj: "Ausruf · interjection", num: "Zahlwort · number",
    adj: "Adjektiv · adjective", part: "Partikel · particle",
  };
  const SMALL_TYPES = new Set(["pron", "art", "det", "prep", "conj", "intj", "num", "part"]);
  const RANKS = window.WORD_RANK || {};
  const EXAMPLE_DATA = window.EXAMPLES || {};

  const dict = (() => {
    const el = {
      search: $("#dictSearch"), sort: $("#dictSort"), types: $$("#dictTypes .chip[data-type]"), top: $("#dictTop"),
      az: $("#dictAZ"), count: $("#dictCount"), list: $("#dictList"), more: $("#dictMore"),
      dialog: $("#dictDialog"), pic: $("#ddPic"), word: $("#ddWord"), en: $("#ddEn"), tags: $("#ddTags"),
      body: $("#ddBody"), examples: $("#ddExamples"), speakBtn: $("#ddSpeak"), close: $("#ddClose"),
    };
    const PAGE = 150;
    let entries = [];
    let filtered = [];
    let shown = PAGE;
    let typeFilter = "";
    let letter = "";
    let current = null;
    let formIndex = new Map();

    function build() {
      const seen = new Set();
      const list = [];
      for (const e of uniqueWords) {
        const key = "n:" + keyOf(e);
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ key, t: "n", lemma: e.noun, display: keyOf(e), en: e.english || "", noun: e, rank: RANKS[key] });
      }
      for (const v of verbs.data) {
        const key = "v:" + v.inf;
        list.push({ key, t: "v", lemma: v.inf.replace(/^sich /, ""), display: v.inf, en: v.en, verb: v, rank: RANKS[key] });
      }
      for (const [w, types, en, comp, sup] of window.WORD_DATA || []) {
        const key = "w:" + w;
        list.push({ key, t: "w", lemma: w, display: w, en, types: types.split(","), comp, sup, rank: RANKS[key] });
      }
      for (const x of list) {
        x.sortKey = x.lemma.toLowerCase();
        x.first = x.sortKey.charAt(0).toLocaleUpperCase("de").replace("Ä", "A").replace("Ö", "O").replace("Ü", "U");
        x.enLow = x.en.toLowerCase();
        x.plural = x.t === "n" ? (pluralOf(x.noun) || "").toLowerCase() : "";
        x.enFirst = x.enLow.split(/\s*[\/,;]\s*/)[0].replace(/^to /, "");
      }
      // All conjugated verb forms → verb, so searching "ging" finds "gehen".
      formIndex = new Map();
      for (const x of list) {
        if (x.t !== "v") continue;
        for (const t of verbs.conjugate(x.verb.row).tables) {
          for (const r of t.rows) {
            for (const tok of r.f.toLowerCase().replace(/!$/, "").split(" ")) {
              if (!formIndex.has(tok)) formIndex.set(tok, new Set());
              formIndex.get(tok).add(x);
            }
          }
        }
      }
      list.sort((a, b) => collator.compare(a.sortKey, b.sortKey) || a.t.localeCompare(b.t));
      entries = list;
      el.az.innerHTML = `<button class="active" data-l="">alle</button>` +
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => `<button data-l="${l}">${l}</button>`).join("");
    }

    const matchesType = (x) => {
      if (!typeFilter) return true;
      if (typeFilter === "n" || typeFilter === "v") return x.t === typeFilter;
      if (x.t !== "w") return false;
      if (typeFilter === "small") return x.types.some((t) => SMALL_TYPES.has(t));
      return x.types.includes(typeFilter);
    };

    function typeLabel(x) {
      if (x.t === "n") return "Nomen · noun";
      if (x.t === "v") return "Verb · verb";
      if (x.types.length === 1) return WORD_TYPES[x.types[0]] || x.types[0];
      return x.types.map((t) => (WORD_TYPES[t] || t).split(" · ")[0]).join(" · ");
    }

    function render() {
      const q = el.search.value.trim().toLowerCase();
      const topOnly = el.top.classList.contains("active");
      const formHits = q ? formIndex.get(q) || new Set() : new Set();
      filtered = entries.filter((x) => {
        if (!matchesType(x)) return false;
        if (topOnly && !(x.rank <= 5000)) return false;
        if (letter && x.first !== letter) return false;
        if (!q) return true;
        return x.sortKey.includes(q) || x.display.toLowerCase().includes(q) || (x.plural && x.plural.includes(q)) ||
          enMatch(x.enLow, q) || (x.t === "v" && formHits.has(x));
      });
      if (q) {
        // Exact word, plural or verb form first, then exact English meaning, then prefix matches.
        const score = (x) =>
          x.sortKey === q ? 0 : x.plural === q || (x.t === "v" && formHits.has(x)) ? 0.5 :
          x.enFirst === q.replace(/^to /, "") ? 0.8 : x.sortKey.startsWith(q) ? 1 : enMatch(x.enLow, q) ? 1.5 : x.sortKey.includes(q) ? 2 : 3;
        filtered.sort((a, b) => score(a) - score(b) || (a.rank || 1e9) - (b.rank || 1e9));
      } else if (el.sort.value === "freq") {
        filtered = filtered.slice().sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9));
      }
      shown = PAGE;
      draw();
    }

    function card(x, i) {
      const star = x.rank <= 5000 ? `<span class="star" title="Top 5000 (#${x.rank})">⭐</span>` : "";
      let main;
      if (x.t === "n") main = `<span class="w-art c-${x.noun.article}">${x.noun.article}</span> ${sylHtml(x.lemma)}`;
      else main = x.display.startsWith("sich ") ? "sich " + sylHtml(x.lemma) : sylHtml(x.display);
      const pic = x.t === "n" ? pictureOf(x.noun) : "";
      const pl = x.t === "n" && pluralText(x.noun) ? `<div class="w-pl">Pl.: ${pluralOf(x.noun) ? "die " + sylHtml(pluralOf(x.noun)) : esc(pluralText(x.noun))}</div>` : "";
      return `<div class="word dict-entry t-${x.t}${x.t === "n" ? " a-" + x.noun.article : ""}${pic ? " has-pic" : ""}" data-i="${i}">
        ${picHtml(pic, "w-pic")}
        <button class="w-say" data-say="${esc(x.display)}" title="Anhören · Listen" aria-label="Anhören · Listen">🔊</button>
        <div class="w-main">${main}${star}</div>
        <div class="d-type">${esc(typeLabel(x))}</div>
        <div class="w-en">${esc(x.en)}</div>
        ${pl}
      </div>`;
    }

    function draw() {
      const n = filtered.length;
      el.count.textContent = `${n.toLocaleString("de-DE")} Wörter · words` + (n > shown ? ` – ${shown} angezeigt · shown` : "");
      el.list.innerHTML = n ? filtered.slice(0, shown).map(card).join("") : `<div class="empty">Keine Wörter gefunden. · No words found.</div>`;
      el.more.hidden = n <= shown;
    }

    function exampleHtml(key) {
      const ex = EXAMPLE_DATA[key];
      if (!ex || !ex.length) return "";
      return `<div class="dd-section"><h3>Beispiel${ex.length > 1 ? "e" : ""} · Example${ex.length > 1 ? "s" : ""}</h3>` +
        ex.map(([de, en, id]) => `<div class="ex">
          <div class="ex-de" data-say="${esc(de)}" title="Anhören · Listen">🔊 ${esc(de)}</div>
          <div class="ex-en">${esc(en)}</div>
          ${id ? `<div class="ex-src"><a href="https://tatoeba.org/de/sentences/show/${id}" target="_blank" rel="noopener">Tatoeba #${id}</a></div>` : ""}
        </div>`).join("") + `</div>`;
    }

    function open(x) {
      current = x;
      const tags = [`<span class="tag">${esc(typeLabel(x))}</span>`];
      if (x.rank) tags.push(`<span class="tag">${x.rank <= 5000 ? "⭐ Top 5000 · " : ""}Häufigkeit · frequency #${x.rank.toLocaleString("de-DE")}</span>`);
      let body = "";
      el.pic.innerHTML = "";
      if (x.t === "n") {
        const e = x.noun;
        el.word.innerHTML = `<span class="c-${e.article}">${e.article}</span> ${sylHtml(e.noun)}`;
        el.pic.innerHTML = picHtml(pictureOf(e), "");
        tags.push(`<span class="tag">${iconOf(e.category)} ${esc(e.category)}</span>`);
        const p = pluralOf(e);
        body = `<div class="dd-section"><h3>Singular · Plural</h3>
          <div class="dd-big"><span class="c-${e.article}">${e.article}</span> ${sylHtml(e.noun)} → ${p ? `<span class="c-die">die</span> ${sylHtml(p)}` : p === "" ? `<span class="muted">kein Plural · no plural</span>` : `<span class="muted">?</span>`}</div></div>`;
      } else if (x.t === "v") {
        el.word.innerHTML = sylHtml(x.display);
        const c = verbs.conjugate(x.verb.row);
        c.tags.forEach((t) => tags.push(`<span class="tag">${esc(t[1])}</span>`));
        body = `<div class="dd-section"><h3>Stammformen · principal parts</h3><div class="dd-big">${esc(c.parts)}</div>
          <p><button class="btn primary" id="ddConj">📋 Konjugation anzeigen · Show conjugation</button></p></div>`;
      } else {
        el.word.innerHTML = sylHtml(x.display);
        if (x.comp) {
          body = `<div class="dd-section"><h3>Steigerung · comparison</h3><div class="dd-big">${esc(x.lemma)} → ${esc(x.comp)} → ${esc(x.sup || "")}</div></div>`;
        }
      }
      el.en.textContent = x.en;
      el.tags.innerHTML = tags.join("");
      el.body.innerHTML = body;
      el.examples.innerHTML = exampleHtml(x.key) || `<p class="muted center">Noch kein Beispielsatz · no example sentence yet.</p>`;
      if (!el.dialog.open) el.dialog.showModal();
    }

    el.list.addEventListener("click", (ev) => {
      const say = ev.target.closest(".w-say");
      if (say) { speak(say.dataset.say, say.closest(".word")); return; }
      const c = ev.target.closest(".dict-entry");
      if (c) open(filtered[Number(c.dataset.i)]);
    });
    el.more.addEventListener("click", () => { shown += PAGE * 2; draw(); });
    el.search.addEventListener("input", render);
    el.sort.addEventListener("change", render);
    el.types.forEach((chip) => chip.addEventListener("click", () => {
      typeFilter = chip.dataset.type;
      el.types.forEach((c) => c.classList.toggle("active", c === chip));
      render();
    }));
    el.top.addEventListener("click", () => { el.top.classList.toggle("active"); render(); });
    el.az.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      letter = b.dataset.l;
      $$("#dictAZ button").forEach((x) => x.classList.toggle("active", x === b));
      render();
    });
    el.body.addEventListener("click", (ev) => {
      if (ev.target.closest("#ddConj") && current) { el.dialog.close(); verbs.openByInf(current.verb.inf); }
    });
    el.examples.addEventListener("click", (ev) => {
      const d = ev.target.closest(".ex-de");
      if (d) speak(d.dataset.say, d, { sentence: true });
    });
    el.speakBtn.addEventListener("click", () => current && speak(current.display, el.speakBtn));
    $("#ddSpeakSyl").addEventListener("click", (ev) => current && speak(current.display, ev.currentTarget, { syllables: true }));
    el.word.addEventListener("click", () => current && speak(current.display, el.word));
    el.close.addEventListener("click", () => el.dialog.close());
    el.dialog.addEventListener("click", (ev) => { if (ev.target === el.dialog) el.dialog.close(); });

    return { refresh() { build(); render(); } };
  })();

  /* ------------------------------------------------------------------ */
  /* Cases (Fälle)                                                       */
  /* ------------------------------------------------------------------ */

  const cases = (() => {
    const CASE_NAMES = { nom: "Nominativ", akk: "Akkusativ", dat: "Dativ", gen: "Genitiv" };
    const CASE_Q = { nom: "Wer oder was?", akk: "Wen oder was?", dat: "Wem?", gen: "Wessen?" };
    const G = { der: "m", die: "f", das: "n" };
    const GENDER_NAMES = { m: "maskulin", f: "feminin", n: "neutrum", pl: "Plural" };
    const ORDER = ["nom", "akk", "dat", "gen"];
    const ART = {
      def: { nom: { m: "der", f: "die", n: "das", pl: "die" }, akk: { m: "den", f: "die", n: "das", pl: "die" },
             dat: { m: "dem", f: "der", n: "dem", pl: "den" }, gen: { m: "des", f: "der", n: "des", pl: "der" } },
      indef: { nom: { m: "ein", f: "eine", n: "ein", pl: "—" }, akk: { m: "einen", f: "eine", n: "ein", pl: "—" },
               dat: { m: "einem", f: "einer", n: "einem", pl: "—" }, gen: { m: "eines", f: "einer", n: "eines", pl: "—" } },
      kein: { nom: { m: "kein", f: "keine", n: "kein", pl: "keine" }, akk: { m: "keinen", f: "keine", n: "kein", pl: "keine" },
              dat: { m: "keinem", f: "keiner", n: "keinem", pl: "keinen" }, gen: { m: "keines", f: "keiner", n: "keines", pl: "keiner" } },
      mein: { nom: { m: "mein", f: "meine", n: "mein", pl: "meine" }, akk: { m: "meinen", f: "meine", n: "mein", pl: "meine" },
              dat: { m: "meinem", f: "meiner", n: "meinem", pl: "meinen" }, gen: { m: "meines", f: "meiner", n: "meines", pl: "meiner" } },
    };
    // [class, article, nom, gen, dat, akk, plural, dative plural, English]
    const NOUNS = (window.CASE_NOUNS || []).map(([cls, art, nom, gen, dat, akk, pl, pld, en]) =>
      ({ cls, art, g: G[art], sg: { nom, akk, dat, gen }, pl: pl ? { nom: pl, akk: pl, dat: pld || pl, gen: pl } : null, en }));

    // Sentence templates. cls: which nouns fit (p person, a animal, b small thing, o big thing); only: "def"/"indef".
    const T = [
      { c: "nom", t: "{NP} ist hier.", tp: "{NP} sind hier.", why: "Subjekt: Wer oder was ist hier?", en: "Subject" },
      { c: "nom", t: "Wo ist {NP}?", tp: "Wo sind {NP}?", why: "Subjekt: Wer oder was ist wo?", en: "Subject", only: "def" },
      { c: "nom", t: "Da kommt {NP}.", tp: "Da kommen {NP}.", why: "Subjekt: Wer kommt?", en: "Subject", cls: "pa" },
      { c: "nom", t: "Das ist {NP}.", why: "nach „sein“ steht der Nominativ: Wer oder was ist das?", en: "after “sein”", only: "indef" },
      { c: "akk", t: "Ich sehe {NP}.", why: "sehen + Akkusativ: Wen oder was sehe ich?", en: "direct object" },
      { c: "akk", t: "Wir malen {NP}.", why: "malen + Akkusativ: Wen oder was malen wir?", en: "direct object" },
      { c: "akk", t: "Ich suche {NP}.", why: "suchen + Akkusativ: Wen oder was suche ich?", en: "direct object" },
      { c: "akk", t: "Ich kaufe {NP}.", why: "kaufen + Akkusativ: Was kaufe ich?", en: "direct object", cls: "b" },
      { c: "akk", t: "Das Geschenk ist für {NP}.", why: "für + Akkusativ", en: "“für” takes the accusative", cls: "pa" },
      { c: "akk", t: "Ich gehe ohne {NP}.", why: "ohne + Akkusativ", en: "“ohne” takes the accusative", cls: "pa" },
      { c: "akk", t: "Ich stelle mich neben {NP}.", why: "neben + Wohin? → Akkusativ", en: "two-way preposition, direction", cls: "pao" },
      { c: "dat", t: "Ich stehe neben {NP}.", why: "neben + Wo? → Dativ", en: "two-way preposition, place", cls: "pao" },
      { c: "dat", t: "Ich sitze hinter {NP}.", why: "hinter + Wo? → Dativ", en: "two-way preposition, place", cls: "pao" },
      { c: "dat", t: "Ich helfe {NP}.", why: "helfen + Dativ: Wem helfe ich?", en: "“helfen” takes the dative", cls: "pa" },
      { c: "dat", t: "Ich spiele mit {NP}.", why: "mit + Dativ", en: "“mit” takes the dative", cls: "pa" },
      { c: "dat", t: "Das gehört {NP}.", why: "gehören + Dativ: Wem gehört das?", en: "“gehören” takes the dative", cls: "p" },
      { c: "gen", t: "Das ist ein Bild {NP}.", why: "Wessen Bild? → Genitiv", en: "possession" },
      { c: "gen", t: "Das ist die Farbe {NP}.", why: "Wessen Farbe? → Genitiv", en: "possession", cls: "aob" },
      { c: "gen", t: "Das ist das Zimmer {NP}.", why: "Wessen Zimmer? → Genitiv", en: "possession", cls: "p" },
    ];

    const el = {
      nav: $$("#caseNav .chip"), mode: $("#cqMode"), caseChips: $$("#cqCases .chip"), plural: $("#cqPlural"), speakOn: $("#cqSpeak"),
      card: $("#cqCard"), badge: $("#cqBadge"), pic: $("#cqPic"), sentence: $("#cqSentence"), hint: $("#cqHint"),
      feedback: $("#cqFeedback"), answers: $("#cqAnswers"), explain: $("#cqExplain"), next: $("#cqNext"), say: $("#cqSay"),
      correct: $("#cqCorrect"), wrong: $("#cqWrong"), streak: $("#cqStreak"),
    };
    const stats = { correct: 0, wrong: 0, streak: 0 };
    let q = null;

    // ---------- sub-pages ----------
    function showSub(name) {
      el.nav.forEach((c) => c.classList.toggle("active", c.dataset.sub === name));
      $$("#tab-cases .case-sub").forEach((d) => { d.hidden = d.id !== `case-${name}`; });
      if (name === "practice" && !q) newQuestion();
    }
    el.nav.forEach((c) => c.addEventListener("click", () => showSub(c.dataset.sub)));

    // Speak any example marked with data-say.
    $("#tab-cases").addEventListener("click", (ev) => {
      const s = ev.target.closest("[data-say]");
      if (s && s.dataset.say && !s.closest("#cqAnswers")) speak(s.dataset.say, s, { sentence: s.dataset.say.includes(" ") });
    });

    // ---------- tables ----------
    function articleTable(kind) {
      const cols = ["m", "f", "n", "pl"];
      return `<table class="data-table case-table"><tr><th></th>${cols.map((g) => `<th>${GENDER_NAMES[g]}</th>`).join("")}</tr>` +
        ORDER.map((c) => `<tr class="row-${c}"><th class="k-${c}">${CASE_NAMES[c]}</th>${cols.map((g) => {
          const v = ART[kind][c][g];
          const changed = c !== "nom" && v !== ART[kind].nom[g] && v !== "—";
          return `<td class="${changed ? "chg" : ""}" data-say="${esc(v === "—" ? "" : v)}">${esc(v)}</td>`;
        }).join("")}</tr>`).join("") + `</table>`;
    }
    function nounTable() {
      const pick = (w) => NOUNS.find((n) => n.sg.nom === w);
      const cols = [pick("Hund"), pick("Katze"), pick("Pferd"), pick("Kind")].filter(Boolean);
      const head = cols.map((n, i) => `<th>${i === 3 ? "Plural" : GENDER_NAMES[n.g]}</th>`).join("");
      return `<table class="data-table case-table"><tr><th></th>${head}</tr>` + ORDER.map((c) => `<tr><th class="k-${c}">${CASE_NAMES[c]}</th>${cols.map((n, i) => {
        const pl = i === 3;
        const g = pl ? "pl" : n.g;
        const txt = `${ART.def[c][g]} ${(pl ? n.pl : n.sg)[c]}`;
        return `<td data-say="${esc(txt)}">${esc(ART.def[c][g])} <b>${esc((pl ? n.pl : n.sg)[c])}</b></td>`;
      }).join("")}</tr>`).join("") + `</table>`;
    }
    function pronounTable() {
      const P = { nom: ["ich", "du", "er", "sie", "es", "wir", "ihr", "sie / Sie"], akk: ["mich", "dich", "ihn", "sie", "es", "uns", "euch", "sie / Sie"],
                  dat: ["mir", "dir", "ihm", "ihr", "ihm", "uns", "euch", "ihnen / Ihnen"] };
      return `<table class="data-table case-table">` + ["nom", "akk", "dat"].map((c) =>
        `<tr><th class="k-${c}">${CASE_NAMES[c]}</th>${P[c].map((w, i) => `<td class="${c !== "nom" && w !== P.nom[i] ? "chg" : ""}" data-say="${esc(w.split(" ")[0])}">${esc(w)}</td>`).join("")}</tr>`).join("") + `</table>`;
    }
    $("#tblDef").innerHTML = articleTable("def");
    $("#tblIndef").innerHTML = articleTable("indef");
    $("#tblKein").innerHTML = articleTable("kein");
    $("#tblMein").innerHTML = articleTable("mein");
    $("#tblNouns").innerHTML = nounTable();
    $("#tblPron").innerHTML = pronounTable();

    // ---------- dative verbs ----------
    const DV = [
      ["helfen", "to help", "Ich helfe dem Kind."], ["danken", "to thank", "Ich danke der Lehrerin."],
      ["gefallen", "to please / to like", "Das Bild gefällt mir."], ["gehören", "to belong to", "Das Buch gehört dem Mädchen."],
      ["antworten", "to answer", "Ich antworte der Oma."], ["folgen", "to follow", "Der Hund folgt dem Jungen."],
      ["gratulieren", "to congratulate", "Wir gratulieren der Mama."], ["schmecken", "to taste (good)", "Die Suppe schmeckt dem Papa."],
      ["passen", "to fit / to suit", "Die Jacke passt mir."], ["glauben", "to believe (someone)", "Ich glaube dir."],
      ["vertrauen", "to trust", "Ich vertraue meinem Freund."], ["zuhören", "to listen to", "Wir hören der Lehrerin zu."],
      ["fehlen", "to be missed", "Du fehlst mir."], ["wehtun", "to hurt", "Der Fuß tut mir weh."],
      ["zeigen", "to show (to someone)", "Ich zeige dem Opa mein Bild."], ["schenken", "to give (as a present)", "Ich schenke der Oma Blumen."],
    ];
    $("#dativeVerbs").innerHTML = DV.map(([v, en, ex]) => `
      <div class="word verb dv-card" data-verb="${esc(v)}" title="Konjugation anzeigen · Show conjugation">
        <button class="w-say" data-say="${esc(ex)}" title="Beispiel anhören · Hear the example">🔊</button>
        <div class="v-inf">${esc(v)}</div>
        <div class="w-en">${esc(en)}</div>
        <div class="dv-ex">${esc(ex)}</div>
      </div>`).join("");
    $("#dativeVerbs").addEventListener("click", (ev) => {
      if (ev.target.closest(".w-say")) return; // handled by the data-say listener
      const c = ev.target.closest(".dv-card");
      if (c) verbs.openByInf(c.dataset.verb);
    });

    // ---------- practice ----------
    const rand = (a) => a[Math.floor(Math.random() * a.length)];
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const activeCases = () => el.caseChips.filter((c) => c.classList.contains("active")).map((c) => c.dataset.case);

    function newQuestion() {
      progress.touch();
      const mode = el.mode.value;
      const artKind = mode === "case" ? (Math.random() < 0.7 ? "def" : "indef") : mode;
      const allowed = activeCases();
      const temps = T.filter((t) => allowed.includes(t.c) && (!t.only || t.only === artKind));
      if (!temps.length) { toast("Wähle mindestens einen Fall. · Choose at least one case."); return; }
      const t = rand(temps);
      const nouns = NOUNS.filter((n) => (t.cls || "paob").includes(n.cls));
      const n = rand(nouns);
      // Plural only with the definite article, and for subject sentences only where a plural verb form exists.
      const canPlural = artKind === "def" && el.plural.checked && n.pl && (t.c !== "nom" || t.tp);
      const plural = !!canPlural && Math.random() < 0.3;
      const g = plural ? "pl" : n.g;
      const article = ART[artKind][t.c][g];
      const noun = (plural ? n.pl : n.sg)[t.c];
      const template = plural && t.tp ? t.tp : t.t;
      const start = template.startsWith("{NP}");
      const full = template.replace("{NP}", `${start ? cap(article) : article} ${noun}`);
      q = { t, n, g, plural, article, noun, template, start, full, artKind, mode, answered: false };
      el.card.className = "card game-card cq-card";
      el.badge.innerHTML = "&nbsp;";
      el.pic.innerHTML = picHtml(pictureOf({ article: n.art, noun: n.sg.nom }), "pic");
      el.hint.textContent = `(${plural ? "Plural · " : ""}${n.en})`;
      el.explain.hidden = true;
      if (mode === "case") {
        el.sentence.innerHTML = esc(template).replace("{NP}", `<span class="cq-np">${esc(start ? cap(article) : article)} ${esc(noun)}</span>`);
        el.feedback.textContent = "Welcher Fall ist das? · Which case is this?";
        el.answers.innerHTML = ORDER.map((c, i) => `<button class="ans cq-ans k-${c}-btn" data-a="${c}">${CASE_NAMES[c]} <kbd>${i + 1}</kbd></button>`).join("");
      } else {
        el.sentence.innerHTML = esc(template).replace("{NP}", `<span class="cq-blank">___</span> ${esc(noun)}`);
        el.feedback.textContent = "Welches Wort passt? · Which word fits?";
        const opts = artKind === "def" ? ["der", "die", "das", "den", "dem", "des"] : ["ein", "eine", "einen", "einem", "einer", "eines"];
        el.answers.innerHTML = opts.map((o, i) => `<button class="ans cq-ans" data-a="${o}">${o} <kbd>${i + 1}</kbd></button>`).join("");
      }
      el.feedback.style.color = "";
    }

    function answer(a) {
      if (!q || q.answered) return;
      q.answered = true;
      const right = q.mode === "case" ? q.t.c : q.article;
      const ok = a === right;
      if (ok) { stats.correct++; stats.streak++; } else { stats.wrong++; stats.streak = 0; }
      progress.record("cases", ok, ok ? null : `${q.article} ${q.noun} (${CASE_NAMES[q.t.c]})`);
      el.correct.textContent = stats.correct; el.wrong.textContent = stats.wrong; el.streak.textContent = stats.streak;
      showPct($("#cqPct"), stats.correct, stats.wrong);
      $$("#cqAnswers .ans").forEach((b) => {
        b.disabled = true;
        if (b.dataset.a === right) b.classList.add("correct", "cq-right");
        else if (b.dataset.a === a) b.classList.add("wrong");
      });
      const c = q.t.c;
      el.card.classList.add(`cq-${c}`);
      el.badge.innerHTML = `<span class="case-badge k-${c}-bg">${CASE_NAMES[c]}</span>`;
      el.sentence.innerHTML = esc(q.template).replace("{NP}", `<span class="k-${c}">${esc(q.start ? cap(q.article) : q.article)} ${esc(q.noun)}</span>`);
      el.feedback.textContent = ok ? rand(["Super! · Great! 🎉", "Richtig! · Correct! ⭐", "Toll! · Well done! 👏"]) : `Leider falsch · Not quite – richtig: „${q.mode === "case" ? CASE_NAMES[right] : right}“`;
      el.feedback.style.color = ok ? "var(--das)" : "var(--die)";
      // Explanation: why this case, and the article row with the right cell marked.
      const row = ["m", "f", "n", "pl"].map((g) => {
        const v = ART[q.artKind][c][g];
        return `<span class="${g === q.g ? "cq-cell on" : "cq-cell"}"><small>${GENDER_NAMES[g]}</small>${esc(v)}</span>`;
      }).join("");
      el.explain.innerHTML = `<p><b class="k-${c}">${CASE_NAMES[c]}</b> – ${esc(q.t.why)} <small class="muted">(${esc(q.t.en)})</small></p>
        <p class="muted">Fragewort: <b>${CASE_Q[c]}</b> · ${GENDER_NAMES[q.g]}${q.plural ? "" : ` (${q.n.art} ${esc(q.n.sg.nom)})`}</p>
        <div class="cq-row">${row}</div>`;
      el.explain.hidden = false;
      if (el.speakOn.checked) speak(q.full, el.sentence, { sentence: true });
    }

    el.answers.addEventListener("click", (ev) => { const b = ev.target.closest(".ans"); if (b) answer(b.dataset.a); });
    el.next.addEventListener("click", newQuestion);
    el.say.addEventListener("click", () => q && speak(q.answered ? q.full : q.template.replace("{NP}", "…"), el.say, { sentence: true }));
    el.mode.addEventListener("change", newQuestion);
    el.plural.addEventListener("change", newQuestion);
    el.caseChips.forEach((chip) => chip.addEventListener("click", () => {
      chip.classList.toggle("active");
      if (!activeCases().length) chip.classList.add("active"); // keep at least one
      newQuestion();
    }));
    document.addEventListener("keydown", (ev) => {
      if (!$("#tab-cases").classList.contains("active") || $("#case-practice").hidden) return;
      if (ev.target.matches(TEXT_INPUT)) return;
      const btns = $$("#cqAnswers .ans");
      const i = Number(ev.key) - 1;
      if (q && !q.answered && i >= 0 && i < btns.length) { answer(btns[i].dataset.a); ev.preventDefault(); }
      else if ((ev.key === "Enter" || ev.key === " ") && q && q.answered) { newQuestion(); ev.preventDefault(); }
    });

    return { showSub, newQuestion };
  })();
  window.__cases = cases;

  /* ------------------------------------------------------------------ */
  /* Sentences: fill the gaps, three levels                              */
  /* ------------------------------------------------------------------ */

  const sentences = (() => {
    const KEY = "artikel.sentences";
    const NONE = "∅"; // punctuation option: no mark at this place
    const TYPES = { n: "Nomen", p: "Pronomen", v: "Verb", a: "Adjektiv", d: "Adverb", z: "Satzzeichen" };
    const LEVELS = { A: "A1/A2", B: "B1/B2", C: "C1/C2" };

    // One sentence per line: text with gaps {type:right|wrong|wrong|wrong} # English # tip (see js/data/sentences.js).
    function parse(line) {
      const [text, en = "", tip = ""] = line.split(" # ").map((x) => x.trim());
      const parts = [], gaps = [];
      let last = 0;
      for (const m of text.matchAll(/\{([npvadz]):([^}]+)\}/g)) {
        const [answer, ...wrong] = m[2].split("|");
        parts.push(text.slice(last, m.index));
        gaps.push({ type: m[1], answer, wrong });
        last = m.index + m[0].length;
      }
      parts.push(text.slice(last));
      return { parts, gaps, en, tip };
    }
    const DATA = {};
    for (const [lvl, block] of Object.entries(window.SENTENCE_DATA || {})) {
      DATA[lvl] = block.split("\n").map((l) => l.trim()).filter(Boolean).map(parse).filter((s) => s.gaps.length);
    }

    const el = {
      levels: $$("#sfLevels .chip"), types: $$("#sfTypes .chip"), mode: $("#sfMode"), english: $("#sfEnglish"), speakOn: $("#sfSpeak"),
      card: $("#sfCard"), badge: $("#sfBadge"), sentence: $("#sfSentence"), hint: $("#sfHint"), feedback: $("#sfFeedback"),
      answers: $("#sfAnswers"), pool: $("#sfPool"), explain: $("#sfExplain"), check: $("#sfCheck"), next: $("#sfNext"), say: $("#sfSay"),
      correct: $("#sfCorrect"), wrong: $("#sfWrong"), streak: $("#sfStreak"),
    };
    const stats = { correct: 0, wrong: 0, streak: 0 };
    let level = "A";
    let deck = [];  // sentences still to come, in random order
    let q = null;   // { s, open: [gap index], multi, chips, fill: {gap index: chip id}, given, answered }
    let drag = null;
    const again = new Set(); // sentences waiting for their second try

    const settings = store.get(KEY, {});
    if (DATA[settings.level]) level = settings.level;
    if ([...el.mode.options].some((o) => o.value === settings.mode)) el.mode.value = settings.mode;
    el.english.checked = settings.english !== false;
    el.speakOn.checked = settings.speak !== false;
    if (Array.isArray(settings.types) && settings.types.some((t) => TYPES[t])) {
      el.types.forEach((c) => c.classList.toggle("active", settings.types.includes(c.dataset.type)));
    }
    el.levels.forEach((c) => c.classList.toggle("active", c.dataset.level === level));

    const rand = (a) => a[Math.floor(Math.random() * a.length)];
    const shuffle = (a) => {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const activeTypes = () => el.types.filter((c) => c.classList.contains("active")).map((c) => c.dataset.type);
    // The gaps of a sentence that may be asked with the chosen word types.
    const askable = (s, types) => s.gaps.map((g, i) => (types.includes(g.type) ? i : -1)).filter((i) => i >= 0);
    const optionHtml = (t) => (t === NONE ? `${NONE} <small>nichts · nothing</small>` : esc(t));
    const chipHtml = (c) => `<button type="button" class="sf-chip" data-chip="${c.id}">${optionHtml(c.text)}</button>`;
    const fullText = (s) => s.parts.map((part, i) => part + (i < s.gaps.length && s.gaps[i].answer !== NONE ? s.gaps[i].answer : "")).join("");
    const gapOf = (id) => q.open.find((i) => q.fill[i] === id);
    const saveSettings = () => store.set(KEY, { level, mode: el.mode.value, types: activeTypes(), english: el.english.checked, speak: el.speakOn.checked });

    function refill() {
      const types = activeTypes();
      let list = (DATA[level] || []).filter((s) => askable(s, types).length);
      if (el.mode.value === "multi") {
        const several = list.filter((s) => askable(s, types).length > 1);
        if (several.length) list = several;
      }
      deck = shuffle(list.slice());
    }

    function gapHtml(i) {
      const g = q.s.gaps[i];
      if (!q.open.includes(i)) return g.answer === NONE ? "" : esc(g.answer);
      if (q.answered) {
        const ok = q.given[i] === g.answer;
        return `<span class="sf-res ${ok ? "ok" : "bad"}">${ok ? "" : `<s>${esc(q.given[i])}</s> `}${esc(g.answer)}</span>`;
      }
      if (!q.multi) return `<span class="cq-blank">___</span>`;
      const chip = q.chips.find((c) => c.id === q.fill[i]);
      return `<span class="sf-gap${chip ? " filled" : ""}" data-gap="${i}">${chip ? chipHtml(chip) : "&nbsp;"}</span>`;
    }
    function render() {
      el.sentence.innerHTML = q.s.parts.map((part, i) => esc(part) + (i < q.s.gaps.length ? gapHtml(i) : "")).join("");
      if (!q.multi || q.answered) return;
      const used = Object.values(q.fill);
      el.pool.innerHTML = q.chips.filter((c) => !used.includes(c.id)).map(chipHtml).join("");
      el.check.disabled = q.open.some((i) => q.fill[i] == null);
    }

    function newQuestion() {
      progress.touch();
      if (!deck.length) refill();
      const types = activeTypes(), mode = el.mode.value;
      let at = deck.length - 1;
      let multi = mode === "multi";
      if (mode === "mix" && Math.random() < 0.4) {
        // Mixed: now and then look ahead for a sentence with several gaps.
        for (let i = deck.length - 1; i >= 0 && !multi; i--) if (askable(deck[i], types).length > 1) { at = i; multi = true; }
      }
      const s = deck.splice(at, 1)[0];
      if (!s) return;
      const can = askable(s, types);
      multi = multi && can.length > 1;
      q = { s, open: multi ? can : [rand(can)], multi, chips: [], fill: {}, given: {}, answered: false };
      if (multi) {
        // The right words plus a few wrong ones, mixed.
        const right = q.open.map((i) => s.gaps[i].answer);
        const extra = [];
        const addWrong = (i) => {
          const w = rand(s.gaps[i].wrong.filter((x) => !right.includes(x) && !extra.includes(x)));
          if (w) extra.push(w);
        };
        q.open.forEach(addWrong);
        if (q.open.length === 2) addWrong(rand(q.open));
        q.chips = shuffle([...right, ...extra]).map((text, id) => ({ id: String(id), text }));
        el.answers.innerHTML = "";
      } else {
        const g = s.gaps[q.open[0]];
        el.answers.innerHTML = shuffle([g.answer, ...g.wrong])
          .map((o, i) => `<button class="ans cq-ans" data-a="${esc(o)}">${optionHtml(o)} <kbd>${i + 1}</kbd></button>`).join("");
      }
      el.card.className = "card game-card sf-card";
      el.badge.textContent = `${LEVELS[level]} · ${[...new Set(q.open.map((i) => TYPES[s.gaps[i].type]))].join(" + ")}`;
      el.hint.textContent = el.english.checked && s.en ? `(${s.en})` : "";
      el.feedback.textContent = multi ? "Zieh die Wörter in die Lücken. · Drag the words into the gaps." : "Was passt in die Lücke? · What fits in the gap?";
      el.feedback.style.color = "";
      el.explain.hidden = true;
      el.answers.hidden = multi;
      el.pool.hidden = !multi;
      el.check.hidden = !multi;
      el.next.blur(); // so that Enter doesn't skip the new sentence
      render();
    }

    function finish(given) {
      if (!q || q.answered) return;
      q.answered = true;
      q.given = given;
      const { s } = q;
      const ok = q.open.every((i) => given[i] === s.gaps[i].answer);
      const full = fullText(s);
      if (ok) { stats.correct++; stats.streak++; } else { stats.wrong++; stats.streak = 0; }
      progress.record("sent", ok, ok ? null : full);
      // A wrong sentence comes back once, a few sentences later.
      if (!ok && !again.has(s) && deck.length > 4) { again.add(s); deck.splice(deck.length - 4, 0, s); } else again.delete(s);
      el.correct.textContent = stats.correct; el.wrong.textContent = stats.wrong; el.streak.textContent = stats.streak;
      showPct($("#sfPct"), stats.correct, stats.wrong);
      $$("#sfAnswers .ans").forEach((b) => {
        b.disabled = true;
        if (b.dataset.a === s.gaps[q.open[0]].answer) b.classList.add("correct", "cq-right");
        else if (b.dataset.a === given[q.open[0]]) b.classList.add("wrong");
      });
      el.pool.hidden = true;
      el.check.hidden = true;
      el.card.classList.add(ok ? "sf-ok" : "sf-bad");
      render();
      el.feedback.textContent = ok ? rand(["Super! · Great! 🎉", "Richtig! · Correct! ⭐", "Toll! · Well done! 👏"]) : "Leider falsch · Not quite – so ist es richtig:";
      el.feedback.style.color = ok ? "var(--das)" : "var(--die)";
      el.hint.textContent = "";
      el.explain.innerHTML = (s.en ? `<p class="muted">${esc(s.en)}</p>` : "") + (s.tip ? `<p>💡 ${esc(s.tip)}</p>` : "");
      el.explain.hidden = !s.en && !s.tip;
      if (el.speakOn.checked) speak(full, el.sentence, { sentence: true });
    }
    const check = () => { if (q && q.multi && !el.check.disabled) finish(Object.fromEntries(q.open.map((i) => [i, q.chips.find((c) => c.id === q.fill[i]).text]))); };

    // ---------- several gaps: drag a word into a gap (or tap it) ----------
    function place(id, gap) {
      const from = gapOf(id), there = q.fill[gap];
      if (from === gap) return;
      q.fill[gap] = id;
      if (from != null) { if (there != null) q.fill[from] = there; else delete q.fill[from]; } // from another gap: swap
      render();
    }
    function unplace(id) {
      const from = gapOf(id);
      if (from != null) { delete q.fill[from]; render(); }
    }
    // Tap: a word in the pool jumps into the first free gap, a word in a gap goes back.
    function tap(id) {
      if (gapOf(id) != null) { unplace(id); return; }
      const free = q.open.find((i) => q.fill[i] == null);
      if (free != null) place(id, free);
    }
    const gapAt = (x, y) => { const t = document.elementFromPoint(x, y); return t ? t.closest("#sfSentence .sf-gap") : null; };
    const markOver = (gap) => $$("#sfSentence .sf-gap").forEach((g) => g.classList.toggle("over", g === gap));

    el.card.addEventListener("pointerdown", (ev) => {
      const chip = ev.target.closest(".sf-chip");
      if (!chip || !q || q.answered || !q.multi || ev.button > 0) return;
      drag = { id: chip.dataset.chip, chip, x: ev.clientX, y: ev.clientY, ghost: null };
      try { chip.setPointerCapture(ev.pointerId); } catch { /* not supported */ }
    });
    el.card.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 8) return; // still a tap
        const r = drag.chip.getBoundingClientRect();
        drag.dx = drag.x - r.left; drag.dy = drag.y - r.top;
        drag.ghost = drag.chip.cloneNode(true);
        drag.ghost.classList.add("sf-ghost");
        document.body.appendChild(drag.ghost);
        drag.chip.classList.add("dragging");
      }
      drag.ghost.style.left = `${ev.clientX - drag.dx}px`;
      drag.ghost.style.top = `${ev.clientY - drag.dy}px`;
      markOver(gapAt(ev.clientX, ev.clientY));
    });
    function endDrag(ev, cancelled) {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (d.ghost) d.ghost.remove();
      d.chip.classList.remove("dragging");
      markOver(null);
      if (cancelled || !q || q.answered) return;
      if (!d.ghost) { tap(d.id); return; }
      const gap = gapAt(ev.clientX, ev.clientY);
      if (gap) place(d.id, Number(gap.dataset.gap)); else unplace(d.id); // dropped outside: back to the pool
    }
    el.card.addEventListener("pointerup", (ev) => endDrag(ev, false));
    el.card.addEventListener("pointercancel", (ev) => endDrag(ev, true));
    // Keyboard (Enter / Space on a focused word) – pointer taps are handled above.
    el.card.addEventListener("click", (ev) => {
      const chip = ev.target.closest(".sf-chip");
      if (chip && ev.detail === 0 && q && q.multi && !q.answered) tap(chip.dataset.chip);
    });

    // ---------- controls ----------
    el.answers.addEventListener("click", (ev) => { const b = ev.target.closest(".ans"); if (b && q) finish({ [q.open[0]]: b.dataset.a }); });
    el.check.addEventListener("click", check);
    el.next.addEventListener("click", newQuestion);
    el.say.addEventListener("click", () => {
      if (!q) return;
      const text = q.answered ? fullText(q.s) : q.s.parts.map((part, i) => part + (i >= q.s.gaps.length ? "" : q.open.includes(i) ? " … " : q.s.gaps[i].answer.replace(NONE, ""))).join("");
      speak(text, el.say, { sentence: true });
    });
    const restart = () => { saveSettings(); deck = []; newQuestion(); };
    el.levels.forEach((chip) => chip.addEventListener("click", () => {
      level = chip.dataset.level;
      el.levels.forEach((c) => c.classList.toggle("active", c === chip));
      restart();
    }));
    el.types.forEach((chip) => chip.addEventListener("click", () => {
      chip.classList.toggle("active");
      if (!activeTypes().length) chip.classList.add("active"); // keep at least one
      restart();
    }));
    el.mode.addEventListener("change", restart);
    el.speakOn.addEventListener("change", saveSettings);
    el.english.addEventListener("change", () => {
      saveSettings();
      if (q && !q.answered) el.hint.textContent = el.english.checked && q.s.en ? `(${q.s.en})` : "";
    });
    document.addEventListener("keydown", (ev) => {
      if (!$("#tab-sentences").classList.contains("active") || !q || ev.target.matches(TEXT_INPUT)) return;
      if (ev.key === "Enter") {
        if (q.answered) newQuestion(); else if (q.multi && !el.check.disabled) check(); else return;
        ev.preventDefault();
        return;
      }
      const btns = $$("#sfAnswers .ans");
      const i = Number(ev.key) - 1;
      if (!q.answered && !q.multi && i >= 0 && i < btns.length) { finish({ [q.open[0]]: btns[i].dataset.a }); ev.preventDefault(); }
    });

    return { show: () => { if (!q) newQuestion(); } };
  })();

  /* ------------------------------------------------------------------ */
  /* Gegensätze · Opposites: list, choose, type, match pairs             */
  /* ------------------------------------------------------------------ */

  const opposites = (() => {
    const KEY = "artikel.opposites"; // { mode, level, group, english, speak }
    const GROUPS = [];               // { id, icon, de, en }
    const PAIRS = [];                // { g, a, b, ea, eb, pa, pb, adv }
    for (const raw of (window.OPPOSITE_DATA || "").split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("//")) continue;
      if (line.startsWith("##")) {
        const [id, icon, de, en] = line.slice(2).split("|").map((x) => x.trim());
        GROUPS.push({ id, icon, de, en });
        continue;
      }
      const adv = line.startsWith("+");
      const [a, b, ea = "", eb = "", pa = "", pb = ""] = line.replace(/^\+/, "").split("|").map((x) => x.trim());
      if (a && b && GROUPS.length) PAIRS.push({ g: GROUPS[GROUPS.length - 1].id, a, b, ea, eb, pa, pb, adv });
    }
    // Every word with all its opposites (both directions, across all groups).
    const OPP = new Map();
    const addOpp = (x, y) => { if (!OPP.has(x)) OPP.set(x, new Set()); OPP.get(x).add(y); };
    // Word kind, so that wrong options look alike: n noun, v verb, a everything else.
    const KIND = new Map();
    for (const p of PAIRS) {
      addOpp(p.a, p.b); addOpp(p.b, p.a);
      for (const w of [p.a, p.b]) KIND.set(w, /^(der|die|das) /.test(w) ? "n" : p.g === "verb" ? "v" : "a");
    }
    const kindOf = (w) => KIND.get(w);
    const bare = (w) => w.replace(/^(der|die|das|sich) /, "");
    const norm = (w) => w.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!]$/, "");

    const el = {
      modes: $$("#opModes .chip"), level: $("#opLevel"), english: $("#opEnglish"), speakOn: $("#opSpeak"), groups: $("#opGroups"),
      listView: $("#opListView"), list: $("#opList"), count: $("#opCount"), play: $("#opPlay"),
      card: $("#opCard"), badge: $("#opBadge"), question: $("#opQuestion"), hint: $("#opHint"), feedback: $("#opFeedback"),
      answers: $("#opAnswers"), typeForm: $("#opTypeForm"), input: $("#opInput"), match: $("#opMatch"), next: $("#opNext"), say: $("#opSay"),
      correct: $("#opCorrect"), wrong: $("#opWrong"), streak: $("#opStreak"), pct: $("#opPct"),
    };
    const settings = store.get(KEY, {});
    let mode = ["list", "choose", "type", "match"].includes(settings.mode) ? settings.mode : "list";
    let group = GROUPS.some((g) => g.id === settings.group) ? settings.group : "";
    if (settings.level === "all") el.level.value = "all";
    el.english.checked = settings.english !== false;
    el.speakOn.checked = settings.speak !== false;
    const save = () => store.set(KEY, { mode, group, level: el.level.value, english: el.english.checked, speak: el.speakOn.checked });

    const stats = { correct: 0, wrong: 0, streak: 0 };
    let deck = [];
    let q = null;        // choose / type: { p, from, to, en, toEn, pic, answered }
    let round = null;    // match: { pairs: [{ p, left, right }], done: Set, pick: index | null }
    const again = [];    // pairs answered wrong, asked again a little later

    const rand = (a) => a[Math.floor(Math.random() * a.length)];
    const shuffle = (a) => {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const groupOf = (id) => GROUPS.find((g) => g.id === id);
    function pool() {
      const all = el.level.value === "all";
      const seen = new Set();
      return PAIRS.filter((p) => {
        if ((group && p.g !== group) || (p.adv && !all)) return false;
        const k = [p.a, p.b].sort().join("|"); // the same pair in two groups shows once
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }
    const pic = (x) => (x ? `<span class="op-pic">${x}</span>` : "");

    // ---------- list ----------
    function renderList() {
      const list = pool();
      el.count.textContent = `· ${list.length} Paare · pairs`;
      el.list.innerHTML = list.map((p, i) => `<div class="word op-pair" data-i="${i}">
          <div class="op-side">${pic(p.pa)}<b>${esc(p.a)}</b>${el.english.checked ? `<small class="muted">${esc(p.ea)}</small>` : ""}</div>
          <span class="op-arrow">↔</span>
          <div class="op-side">${pic(p.pb)}<b>${esc(p.b)}</b>${el.english.checked ? `<small class="muted">${esc(p.eb)}</small>` : ""}</div>
        </div>`).join("");
      el.list.onclick = (ev) => {
        const c = ev.target.closest(".op-pair");
        if (c) { const p = list[+c.dataset.i]; speak(`${p.a} – ${p.b}`, c, { sentence: true }); }
      };
    }

    // ---------- choose / type ----------
    function nextPair() {
      if (again.length && Math.random() < 0.35) return again.shift();
      if (!deck.length) deck = shuffle(pool().slice());
      return deck.pop();
    }
    function record(ok, p, from) {
      if (ok) { stats.correct++; stats.streak++; } else { stats.wrong++; stats.streak = 0; }
      const to = from === p.a ? p.b : p.a;
      progress.record("opp", ok, ok ? null : `${from} ↔ ${to}`);
      if (!ok && again.length < 10 && !again.includes(p)) again.push(p);
      el.correct.textContent = stats.correct; el.wrong.textContent = stats.wrong; el.streak.textContent = stats.streak;
      showPct(el.pct, stats.correct, stats.wrong);
    }
    function newQuestion() {
      progress.touch();
      el.card.className = "card game-card op-card";
      el.feedback.style.color = "";
      el.answers.hidden = mode !== "choose";
      el.typeForm.hidden = mode !== "type";
      el.match.hidden = mode !== "match";
      el.next.blur();
      if (mode === "match") { newRound(); return; }
      const p = nextPair();
      if (!p) return;
      const flip = Math.random() < 0.5;
      q = { p, from: flip ? p.b : p.a, to: flip ? p.a : p.b, en: flip ? p.eb : p.ea, toEn: flip ? p.ea : p.eb, pic: flip ? p.pb : p.pa, toPic: flip ? p.pa : p.pb, answered: false };
      const g = groupOf(p.g);
      el.badge.textContent = `${g.icon} ${g.de} · ${g.en}`;
      el.question.innerHTML = `${pic(q.pic)}<span class="op-word sayable">${esc(q.from)}</span>`;
      el.hint.textContent = el.english.checked && q.en ? `(${q.en})` : "";
      el.feedback.textContent = "Was ist das Gegenteil? · What is the opposite?";
      if (mode === "choose") {
        const right = OPP.get(q.from);
        const kind = kindOf(q.from);
        const art = (w) => (w.match(/^(der|die|das) /) || [""])[0];
        // Wrong options: words of the same kind that are not an opposite of the word (nouns with the same article first).
        let cands = [...new Set(PAIRS.flatMap((x) => [x.a, x.b]))].filter((w) => w !== q.from && !right.has(w) && kindOf(w) === kind && !OPP.get(w).has(q.from));
        const same = cands.filter((w) => kind !== "n" || art(w) === art(q.to));
        if (same.length >= 3) cands = same;
        const wrong = shuffle(cands).slice(0, 3);
        el.answers.innerHTML = shuffle([q.to, ...wrong]).map((o, i) => `<button class="ans cq-ans" data-a="${esc(o)}">${esc(o)} <kbd>${i + 1}</kbd></button>`).join("");
      } else {
        el.input.value = "";
        el.input.disabled = false;
        el.input.className = "";
        setTimeout(() => el.input.focus(), 0);
      }
      if (el.speakOn.checked) speak(q.from, el.question);
    }
    function finish(given) {
      if (!q || q.answered) return;
      q.answered = true;
      const right = OPP.get(q.from);
      let ok = right.has(given);
      let note = "";
      if (mode === "type") {
        const g = norm(given);
        const hit = [...right].find((w) => norm(w) === g || norm(bare(w)) === g);
        ok = !!hit;
        if (hit && norm(hit) !== g) note = `Mit Artikel · with article: <b>${esc(hit)}</b>`;
        else if (hit && hit !== given.trim()) note = `Achte auf Groß- und Kleinschreibung · mind the capitals: <b>${esc(hit)}</b>`;
        if (hit) q.to = hit;
        el.input.disabled = true;
        el.input.className = ok ? "ok" : "bad";
      }
      record(ok, q.p, q.from);
      $$("#opAnswers .ans").forEach((b) => {
        b.disabled = true;
        if (b.dataset.a === q.to) b.classList.add("correct", "cq-right");
        else if (b.dataset.a === given) b.classList.add("wrong");
      });
      el.card.classList.add(ok ? "sf-ok" : "sf-bad");
      const others = [...right].filter((w) => w !== q.to);
      el.question.innerHTML = `${pic(q.pic)}<span class="op-word">${esc(q.from)}</span> <span class="op-arrow">↔</span> ${pic(q.toPic)}<span class="op-word op-to">${esc(q.to)}</span>`;
      el.hint.textContent = el.english.checked ? `${q.en} ↔ ${q.toEn}` : "";
      el.feedback.innerHTML = (ok ? rand(["Super! · Great! 🎉", "Richtig! · Correct! ⭐", "Toll! · Well done! 👏"]) : `Leider falsch · Not quite – richtig: „${esc(q.to)}“`) +
        (note ? `<br><small>${note}</small>` : "") + (others.length ? `<br><small class="muted">Auch richtig · also right: ${others.map(esc).join(", ")}</small>` : "");
      el.feedback.style.color = ok ? "var(--das)" : "var(--die)";
      if (el.speakOn.checked) speak(`${q.from} – ${q.to}`, el.question, { sentence: true });
    }

    // ---------- match pairs ----------
    function newRound() {
      // Five pairs, none of whose words is also an opposite of a word in another pair (alt – jung, alt – neu).
      const list = [];
      for (const p of shuffle(pool().slice())) {
        if (list.length === 5) break;
        if (list.some((x) => [x.a, x.b].some((w) => OPP.get(w).has(p.a) || OPP.get(w).has(p.b)))) continue;
        list.push(p);
      }
      const pairs = list.map((p) => (Math.random() < 0.5 ? { p, left: p.a, right: p.b } : { p, left: p.b, right: p.a }));
      round = { pairs, done: new Set(), pick: null, rightOrder: shuffle(pairs.map((_, i) => i)), missed: new Set() };
      el.badge.textContent = group ? `${groupOf(group).icon} ${groupOf(group).de} · ${groupOf(group).en}` : "↔️ Alle Gruppen · all groups";
      el.question.innerHTML = "";
      el.hint.textContent = "";
      el.feedback.textContent = "Tippe ein Wort links und dann sein Gegenteil rechts. · Tap a word on the left, then its opposite on the right.";
      renderMatch();
    }
    function renderMatch() {
      const btn = (i, side) => {
        const x = round.pairs[i], w = side === "l" ? x.left : x.right;
        const done = round.done.has(i), picked = side === "l" && round.pick === i;
        const en = el.english.checked ? `<small>${esc(w === x.p.a ? x.p.ea : x.p.eb)}</small>` : "";
        return `<button type="button" class="op-m${done ? " done" : ""}${picked ? " picked" : ""}" data-side="${side}" data-i="${i}" ${done ? "disabled" : ""}>${esc(w)}${en}</button>`;
      };
      el.match.innerHTML = `<div class="op-col">${round.pairs.map((_, i) => btn(i, "l")).join("")}</div>
        <div class="op-col">${round.rightOrder.map((i) => btn(i, "r")).join("")}</div>`;
    }
    el.match.addEventListener("click", (ev) => {
      const b = ev.target.closest(".op-m");
      if (!b || !round || b.disabled) return;
      const i = +b.dataset.i;
      if (b.dataset.side === "l") {
        round.pick = round.pick === i ? null : i;
        speak(round.pairs[i].left, b);
        renderMatch();
        return;
      }
      if (round.pick == null) { el.feedback.textContent = "Erst ein Wort links antippen. · First tap a word on the left."; return; }
      const x = round.pairs[round.pick];
      if (i === round.pick) {
        round.done.add(round.pick);
        if (!round.missed.has(round.pick)) record(true, x.p, x.left);
        round.pick = null;
        if (el.speakOn.checked) speak(`${x.left} – ${x.right}`, null, { sentence: true });
        renderMatch();
        if (round.done.size === round.pairs.length) {
          el.feedback.textContent = round.missed.size ? `Geschafft! · Done! (${round.missed.size} Fehler · mistakes) – Weiter ⏎` : "Alle richtig! · All correct! 🎉 – Weiter ⏎";
          el.feedback.style.color = "var(--das)";
          el.card.classList.add("sf-ok");
        } else { el.feedback.textContent = rand(["Richtig! ⭐", "Super! 🎉", "Genau! 👏"]); el.feedback.style.color = "var(--das)"; }
      } else {
        if (!round.missed.has(round.pick)) { round.missed.add(round.pick); record(false, x.p, x.left); }
        el.feedback.textContent = `„${round.pairs[i].right}“ ist nicht das Gegenteil von „${x.left}“. · Try again.`;
        el.feedback.style.color = "var(--die)";
        b.classList.add("shake");
        setTimeout(() => b.classList.remove("shake"), 400);
      }
    });

    // ---------- settings ----------
    function renderGroups() {
      const chip = (id, label) => `<button class="chip${group === id ? " active" : ""}" data-group="${id}">${label}</button>`;
      el.groups.innerHTML = chip("", "↔️ Alle <small>all</small>") + GROUPS.map((g) => chip(g.id, `${g.icon} ${esc(g.de)} <small>${esc(g.en)}</small>`)).join("");
    }
    function apply() {
      save();
      el.modes.forEach((c) => c.classList.toggle("active", c.dataset.mode === mode));
      el.listView.hidden = mode !== "list";
      el.play.hidden = mode === "list";
      deck = []; again.length = 0; q = null; round = null;
      if (mode === "list") renderList(); else newQuestion();
    }
    el.modes.forEach((c) => c.addEventListener("click", () => { mode = c.dataset.mode; apply(); }));
    el.groups.addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip");
      if (!c) return;
      group = c.dataset.group;
      renderGroups();
      apply();
    });
    el.level.addEventListener("change", apply);
    el.speakOn.addEventListener("change", save);
    el.english.addEventListener("change", () => {
      save();
      if (mode === "list") renderList();
      else if (mode === "match" && round) renderMatch();
      else if (q && !q.answered) el.hint.textContent = el.english.checked && q.en ? `(${q.en})` : "";
    });
    el.answers.addEventListener("click", (ev) => { const b = ev.target.closest(".ans"); if (b) finish(b.dataset.a); });
    el.typeForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (q && q.answered) { newQuestion(); return; }
      if (el.input.value.trim()) finish(el.input.value);
    });
    el.question.addEventListener("click", (ev) => { if (q && ev.target.closest(".op-word")) speak(ev.target.closest(".op-word").textContent, ev.target.closest(".op-word")); });
    el.next.addEventListener("click", newQuestion);
    el.say.addEventListener("click", () => {
      if (mode === "match" && round) { speak(round.pairs.map((x) => x.left).join(", "), el.say, { sentence: true }); return; }
      if (q) speak(q.answered ? `${q.from} – ${q.to}` : q.from, el.say, { sentence: !!q.answered });
    });
    document.addEventListener("keydown", (ev) => {
      if (!$("#tab-opposites").classList.contains("active") || mode === "list" || ev.target.matches(TEXT_INPUT)) return;
      if (ev.key === "Enter") {
        if (mode === "match" ? round && round.done.size === round.pairs.length : q && q.answered) { newQuestion(); ev.preventDefault(); }
        return;
      }
      const btns = $$("#opAnswers .ans");
      const i = Number(ev.key) - 1;
      if (mode === "choose" && q && !q.answered && i >= 0 && i < btns.length) { finish(btns[i].dataset.a); ev.preventDefault(); }
    });

    renderGroups();
    let shown = false;
    return { show: () => { if (!shown) { shown = true; apply(); } } };
  })();

  /* ------------------------------------------------------------------ */
  /* Probe · Test (German tests for Klasse 3 and 4)                      */
  /* ------------------------------------------------------------------ */

  const exam = (() => {
    const D = window.EXAM_DATA || {};
    const KEY = "artikel.exam";          // { klasse, len, topics }
    const SEEN_KEY = "artikel.examSeen"; // { topic: [item keys asked recently] }
    const SEEN_KEEP = 200;
    const BLANK = "\u0000";              // marks a gap in an input item's text

    const TOPICS = [
      { id: "dictation", icon: "🎧", de: "Diktat", en: "dictation", group: "rl" },
      { id: "reading", icon: "📖", de: "Lesen", en: "reading", group: "l" },
      { id: "verbs", icon: "🔤", de: "Verben im Präsens", en: "present tense", group: "g" },
      { id: "past", icon: "⏪", de: "Präteritum & Perfekt", en: "past tenses", group: "g" },
      { id: "tenses", icon: "🕰️", de: "Zeitformen erkennen", en: "which tense?", group: "g" },
      { id: "compare", icon: "📈", de: "Steigerung", en: "comparison", group: "g" },
      { id: "plural", icon: "👥", de: "Einzahl & Mehrzahl", en: "singular & plural", group: "g" },
      { id: "article", icon: "🎯", de: "Artikel der/die/das", en: "articles", group: "g" },
      { id: "pronoun", icon: "👉", de: "Pronomen er/sie/es", en: "pronouns", group: "g" },
      { id: "wordtype", icon: "🏷️", de: "Wortarten", en: "word types", group: "g" },
      { id: "parts", icon: "🧩", de: "Subjekt & Prädikat", en: "subject & predicate", group: "g", from: 4 },
      { id: "opposite", icon: "↔️", de: "Gegenteile", en: "opposites", group: "w" },
      { id: "compound", icon: "🧱", de: "Zusammengesetzte Nomen", en: "compound nouns", group: "w" },
      { id: "abc", icon: "🔠", de: "ABC ordnen", en: "alphabetical order", group: "w" },
      { id: "syllable", icon: "◡", de: "Silben", en: "syllables", group: "w" },
      { id: "spelling", icon: "✏️", de: "Rechtschreibung", en: "spelling", group: "r" },
      { id: "capital", icon: "🔡", de: "Groß- und Kleinschreibung", en: "capital letters", group: "r" },
      { id: "punct", icon: "❗", de: "Satzzeichen", en: "punctuation", group: "r" },
    ];
    const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
    const LENGTHS = { short: { n: 4, dict: 3, read: 4 }, normal: { n: 6, dict: 4, read: 5 }, long: { n: 8, dict: 6, read: 6 } };
    const NOTES = ["", "sehr gut", "gut", "befriedigend", "ausreichend", "mangelhaft", "ungenügend"];
    const NOTES_EN = ["", "very good", "good", "satisfactory", "sufficient", "poor", "insufficient"];
    const noteOf = (pct) => (pct >= 92 ? 1 : pct >= 81 ? 2 : pct >= 67 ? 3 : pct >= 50 ? 4 : pct >= 30 ? 5 : 6);

    // ---------- helpers ----------
    const rnd = (n) => Math.floor(Math.random() * n);
    const rand = (a) => a[rnd(a.length)];
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const lines = (s) => String(s || "").split("\n").map((l) => l.trim()).filter(Boolean);
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const norm = (s) => String(s).normalize("NFC").replace(/[„“”«»]/g, '"').replace(/[‚‘’`´]/g, "'").replace(/\s+/g, " ").trim();
    const UML = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
    const umlaut = (w) => w.replace(/au/, "äu").replace(/^([^aou]*)([aou])/i, (m, pre, v) => (pre.endsWith("ä") ? m : pre + UML[v]));
    const words = (s) => s.split(/\s+/).filter(Boolean);

    // Prefer items that were not asked recently, so every test is different.
    let seen = store.get(SEEN_KEY, {});
    function fresh(topic, list, n, keyOf = (x) => x) {
      const recent = new Set(seen[topic] || []);
      const unseen = shuffle(list.filter((x) => !recent.has(keyOf(x))));
      if (unseen.length >= n) return unseen.slice(0, n);
      // Not enough new ones: add the ones asked longest ago.
      const order = seen[topic] || [];
      const old = list.filter((x) => recent.has(keyOf(x))).sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)));
      return unseen.concat(old.slice(0, n - unseen.length));
    }
    function markSeen(topic, keys) {
      const list = (seen[topic] || []).filter((k) => !keys.includes(k)).concat(keys);
      seen[topic] = list.slice(-SEEN_KEEP);
      store.set(SEEN_KEY, seen);
    }

    // ---------- word material ----------
    const forClass = (k) => (x) => (x.k || 3) <= k;
    const withClass = (l) => { const p = l.split("|"); const last = p[p.length - 1]; return /^[34]$/.test(last) ? { p: p.slice(0, -1), k: Number(last) } : { p, k: 3 }; };

    const VERB_ROWS = new Map((window.VERB_DATA || []).map((r) => [r[0], r]));
    const VERBS = lines(D.verbs).map(withClass).map(({ p: [inf, comp], k }) => {
      const src = VERB_ROWS.get(inf);
      if (!src) return null;
      const row = src.slice();
      const fix = (D.verbFix || {})[inf] || {};
      if (fix.prat) row[5] = fix.prat;
      if (fix.aux) row[9] = fix.aux;
      const c = conjugate(row);
      const pres = c.tables[0].rows.map((r) => r.f);
      const prat = c.tables[1].rows.map((r) => r.f);
      if (pres.length !== 6) return null;
      return { inf, comp, k, pres, prat, p2: row[6], aux: row[9] === "sein" ? "sein" : "haben", irregular: c.tags.some((t) => t[0] === "irregular") };
    }).filter(Boolean);

    const ADJ = lines(D.adjectives).map(withClass).map(({ p: [pos, comp, sup], k }) => ({ pos, comp, sup, k }));
    const ADJ_BY = new Map(ADJ.map((a) => [a.pos, a]));
    const COMPARE = lines(D.compare).map((l) => { const [t, text, adj] = l.split("|"); return { t, text, adj }; }).filter((c) => ADJ_BY.has(c.adj));
    const OPPOSITES = lines(D.opposites).map((l) => { const [w, o] = l.split("|"); return { w, o: o.split(",").map((x) => x.trim()) }; });
    const COMPOUNDS = lines(D.compounds).map(withClass).map(({ p: [a, b, c], k }) => ({ a, b, c, k }));
    const PUNCT = lines(D.punct);
    const PARTS = lines(D.parts);
    const DICTATION = { 3: lines(D.dictation3), 4: lines(D.dictation4) };
    const READING = D.reading || [];

    // Subjects for each person: ich, du, er/sie/es, wir, ihr, sie.
    const SUBJ = [["ich"], ["du"], ["er", "sie", "Mama", "Papa", "Lena", "Tom", "Oma", "Opa", "mein Freund", "meine Schwester"], ["wir"], ["ihr"], ["sie", "die Kinder", "Lena und Tom", "meine Eltern"]];
    const AUX_PRES = { haben: AUX.haben.pres, sein: AUX.sein.pres };

    // Nouns of the Grundschule list (Klasse 1–4) with their plurals.
    let nounCache = null;
    function schoolNouns() {
      if (nounCache) return nounCache;
      const pinned = (window.NOUN_DATA || []).find((b) => b.pinned);
      const list = base.entries.filter((e) => pinned && e.category === pinned.category);
      nounCache = list.map((e) => ({ ...e, pl: PLURALS[keyOf(e)] })).filter((e) => !/\s|-/.test(e.noun));
      return nounCache;
    }
    let dictionary = null; // every known word, lower case (to keep made-up misspellings from being real words)
    function known(w) {
      if (!dictionary) {
        dictionary = new Set();
        for (const e of uniqueWords) dictionary.add(e.noun.toLowerCase());
        for (const p of Object.values(PLURALS)) if (p) dictionary.add(String(p).toLowerCase());
        for (const r of window.VERB_DATA || []) r.slice(0, 1).concat(r.slice(2, 8)).forEach((f) => dictionary.add(String(f).toLowerCase()));
        for (const r of window.WORD_DATA || []) [r[0], r[3], r[4]].forEach((f) => f && dictionary.add(String(f).toLowerCase().replace(/^am /, "")));
      }
      return dictionary.has(w.toLowerCase());
    }

    // ---------- item makers ----------
    // input: text with BLANK marks, answers = one list of accepted answers per gap.
    const input = (text, answers, o = {}) => ({ kind: "input", text, answers: answers.map((a) => [].concat(a)), ...o });
    const choice = (text, options, answer, o = {}) => ({ kind: "choice", text, options: shuffle(Array.from(new Set(options))), answer, ...o });
    const fixedChoice = (text, options, answer, o = {}) => ({ kind: "choice", text, options, answer, ...o });
    const B = BLANK;

    // ---------- task generators: (n, klasse) → task ----------
    const GEN = {
      verbs(n, k) {
        const pool = VERBS.filter(forClass(k));
        const irr = fresh("verbs", pool.filter((v) => v.irregular), Math.ceil(n / 2), (v) => v.inf);
        const reg = fresh("verbs", pool.filter((v) => !v.irregular), n - irr.length, (v) => v.inf);
        const pick = shuffle(irr.concat(reg));
        const items = pick.map((v, idx) => {
          // Every fourth item asks for the infinitive ("er läuft" → "laufen").
          if (idx % 4 === 3) {
            const i = rand([1, 2, 4]);
            const form = `${SUBJ[i][0]} ${v.pres[i]}`;
            return input(`${form} → Grundform: ${B}`, [v.inf], { key: v.inf, show: `${form} → ${v.inf}`, label: `${form} → ${v.inf}` });
          }
          const i = rnd(6), subj = rand(SUBJ[i]);
          const full = `${cap(subj)} ${v.pres[i]} ${v.comp}.`;
          return input(`${cap(subj)} ${B} ${v.comp}.`, [v.pres[i]], { key: v.inf, hint: v.inf, show: full, say: full, label: full, tag: v.irregular ? "⚡" : "" });
        });
        return { title: "Verben im Präsens", en: "Present tense", instruction: "Setze das Verb in der richtigen Form ein. · Write the verb in the right form.", items };
      },

      past(n, k) {
        const pool = VERBS.filter(forClass(k));
        const pick = fresh("past", pool, n, (v) => v.inf);
        const items = pick.map((v, idx) => {
          const i = rnd(6), subj = rand(SUBJ[i]);
          if (idx % 2 === 0) {
            const full = `Gestern ${v.prat[i]} ${subj} ${v.comp}.`;
            return input(`Gestern ${B} ${subj} ${v.comp}.`, [v.prat[i]], { key: v.inf, hint: `${v.inf} · Präteritum`, show: full, say: full, label: full });
          }
          const aux = AUX_PRES[v.aux][i];
          const full = `${cap(subj)} ${aux} ${v.comp} ${v.p2}.`;
          return input(`${cap(subj)} ${B} ${v.comp} ${B}.`, [aux, v.p2], { key: v.inf, hint: `${v.inf} · Perfekt`, show: full, say: full, label: full });
        });
        return { title: "Präteritum & Perfekt", en: "Past tenses", instruction: "Was ist schon passiert? Setze das Verb in der genannten Zeitform ein. · Put the verb into the tense given.", items };
      },

      tenses(n, k) {
        const names = k >= 4 ? ["Präsens", "Präteritum", "Perfekt", "Futur"] : ["Präsens", "Präteritum", "Perfekt"];
        const pick = fresh("tenses", VERBS.filter(forClass(k)), n, (v) => v.inf);
        const items = pick.map((v, idx) => {
          const i = rnd(6), subj = cap(rand(SUBJ[i]));
          const t = names[(idx + rnd(names.length)) % names.length];
          const s = t === "Präsens" ? `${subj} ${v.pres[i]} ${v.comp}.`
            : t === "Präteritum" ? `${subj} ${v.prat[i]} ${v.comp}.`
            : t === "Perfekt" ? `${subj} ${AUX_PRES[v.aux][i]} ${v.comp} ${v.p2}.`
            : `${subj} ${WERDEN[i]} ${v.comp} ${v.inf}.`;
          return fixedChoice(esc(s), names, t, { key: v.inf, say: s, label: `${s} (${t})` });
        });
        return { title: "Zeitformen erkennen", en: "Which tense?", instruction: "In welcher Zeitform steht der Satz? · Which tense is the sentence in?", items };
      },

      compare(n, k) {
        const adjs = ADJ.filter(forClass(k));
        const items = [];
        // 1) Fill in the comparison table.
        for (const a of fresh("compare", adjs, Math.ceil(n / 3), (a) => "t:" + a.pos)) {
          items.push(input(`${a.pos} – ${B} – am ${B}`, [a.comp, a.sup.replace(/^am /, "")], { key: "t:" + a.pos, show: `${a.pos} – ${a.comp} – ${a.sup}`, label: `${a.pos} – ${a.comp} – ${a.sup}`, say: `${a.pos}, ${a.comp}, ${a.sup}` }));
        }
        // 2) Which row is right? (irregular and umlaut adjectives are the interesting ones)
        const tricky = adjs.filter((a) => a.comp !== a.pos + "er" && a.comp !== a.pos + "r");
        for (const a of fresh("compare", tricky, Math.ceil(n / 3), (a) => "c:" + a.pos)) {
          const regC = a.pos + (a.pos.endsWith("e") ? "r" : "er");
          const regS = "am " + a.pos + (/[sßztd]$/.test(a.pos) ? "esten" : "sten");
          const um = umlaut(a.pos);
          const wrong = [`${a.pos} – ${regC} – ${regS}`, `${a.pos} – ${um + (um.endsWith("e") ? "r" : "er")} – am ${um}sten`, `${a.pos} – ${a.comp} – am ${a.pos}sten`, `${a.pos} – ${regC} – ${a.sup}`];
          const right = `${a.pos} – ${a.comp} – ${a.sup}`;
          const opts = shuffle(wrong.filter((w) => w !== right)).slice(0, 2);
          items.push(choice("Welche Reihe ist richtig? · Which row is right?", [right, ...opts], right, { key: "c:" + a.pos, label: right }));
        }
        // 3) Sentences.
        for (const c of fresh("compare", COMPARE.filter((c) => ADJ_BY.get(c.adj).k <= k), n - items.length, (c) => "s:" + c.text)) {
          const a = ADJ_BY.get(c.adj);
          const sup = c.t === "S";
          const text = c.text.replace("_", sup ? `am ${B}` : B);
          const ans = sup ? a.sup.replace(/^am /, "") : a.comp;
          const full = c.text.replace("_", sup ? a.sup : a.comp);
          items.push(input(text, [ans], { key: "s:" + c.text, hint: c.adj, show: full, say: full, label: full }));
        }
        return { title: "Steigerung der Adjektive", en: "Comparison of adjectives", instruction: "Steigere die Adjektive: Grundstufe – Vergleichsstufe – Höchststufe. · Compare the adjectives.", items: shuffle(items) };
      },

      plural(n) {
        const nouns = schoolNouns().filter((e) => e.pl && e.pl !== "");
        const pick = fresh("plural", nouns, n, keyOf);
        const items = pick.map((e, idx) => {
          const pl = e.pl;
          if (idx % 3 === 2) { // plural → singular with article
            return input(`die ${pl} → ${B} ${B}`, [e.article, e.noun], { key: keyOf(e), show: `die ${pl} → ${e.article} ${e.noun}`, label: `die ${pl} → ${e.article} ${e.noun}`, say: `die ${pl}, ${e.article} ${e.noun}`, caps: true });
          }
          if (idx % 3 === 1) { // multiple choice
            const stem = e.noun;
            const soft = /(e|el|er)$/.test(stem); // these take -n, the others -en
            const cands = [soft ? stem + "n" : stem + "en", stem + "s", soft ? stem : stem + "e", stem + "er", umlaut(stem) + (soft ? "" : "e"), umlaut(stem) + "er"]
              .filter((w) => w !== pl && w !== stem + "ss" && w.length > 1);
            const opts = shuffle(Array.from(new Set(cands))).slice(0, 2).map((w) => "die " + w);
            return choice(`${esc(e.article)} ${esc(e.noun)} → ?`, [`die ${pl}`, ...opts], `die ${pl}`, { key: keyOf(e), label: `${e.article} ${e.noun} → die ${pl}`, say: `${e.article} ${e.noun}, die ${pl}` });
          }
          return input(`${e.article} ${e.noun} → die ${B}`, [pl], { key: keyOf(e), show: `${e.article} ${e.noun} → die ${pl}`, label: `${e.article} ${e.noun} → die ${pl}`, say: `${e.article} ${e.noun}, die ${pl}`, caps: true });
        });
        return { title: "Einzahl und Mehrzahl", en: "Singular and plural", instruction: "Schreibe die Mehrzahl (oder die Einzahl mit Artikel). · Write the plural (or the singular with its article).", items };
      },

      article(n) {
        const pick = fresh("article", schoolNouns(), n, keyOf);
        const items = pick.map((e) => fixedChoice(`${picHtml(pictureOf(e), "ex-pic")} ${esc(e.noun)}`, ARTICLES, e.article, { key: keyOf(e), label: keyOf(e), say: keyOf(e), artBtns: true }));
        return { title: "Der, die oder das?", en: "Articles", instruction: "Welcher Artikel passt? · Which article fits?", items };
      },

      pronoun(n) {
        const pick = fresh("pronoun", schoolNouns(), n, keyOf);
        const items = pick.map((e, idx) => {
          const plural = idx % 3 === 2 && e.pl;
          const pron = plural ? "sie" : { der: "er", die: "sie", das: "es" }[e.article];
          const q = plural ? `Wo sind die ${e.pl}?` : `Wo ist ${e.article} ${e.noun}?`;
          const full = `${q} – ${cap(pron)} ${plural ? "sind" : "ist"} hier.`;
          return fixedChoice(`${esc(q)} – <span class="cq-blank">___</span> ${plural ? "sind" : "ist"} hier.`, ["er", "sie", "es"], pron, { key: keyOf(e), label: full, say: full });
        });
        return { title: "Pronomen", en: "Pronouns", instruction: "Welches Pronomen ersetzt das Nomen? · Which pronoun replaces the noun?", items };
      },

      wordtype(n, k) {
        const types = ["Nomen", "Verb", "Adjektiv"];
        const items = [];
        for (let i = 0, tries = 0; i < n && tries < 100; i++, tries++) {
          const t = types[(i + rnd(3)) % 3];
          let w;
          if (t === "Nomen") w = fresh("wordtype", schoolNouns(), 1, keyOf)[0]?.noun;
          else if (t === "Verb") { const v = fresh("wordtype", VERBS.filter(forClass(k)), 1, (v) => v.inf)[0]; w = rnd(2) ? v.inf : v.pres[2]; }
          else { const a = fresh("wordtype", ADJ.filter(forClass(k)), 1, (a) => a.pos)[0]; w = rnd(3) ? a.pos : a.comp; }
          if (!w || items.some((x) => x.key === w)) { i--; continue; }
          markSeen("wordtype", [w]);
          items.push(fixedChoice(`<b class="ex-big">${esc(w)}</b>`, types, t, { key: w, label: `${w} (${t})`, say: w }));
        }
        return { title: "Wortarten", en: "Word types", instruction: "Ist das Wort ein Nomen, ein Verb oder ein Adjektiv? · Noun, verb or adjective?", items };
      },

      parts(n) {
        const pick = fresh("parts", PARTS, n);
        const items = pick.map((line, idx) => {
          const toks = [];
          const re = /\[([^\]]+)\]|\{([^}]+)\}|(\S+)/g;
          let m;
          while ((m = re.exec(line))) {
            if (m[1]) words(m[1]).forEach((w) => toks.push({ w, s: true }));
            else if (m[2]) words(m[2]).forEach((w) => toks.push({ w, p: true }));
            else if (/^[.,!?]$/.test(m[3]) && toks.length) toks[toks.length - 1].w += m[3]; // "Telefon" + "." → "Telefon."
            else toks.push({ w: m[3] });
          }
          const want = idx % 2 ? "p" : "s";
          const sentence = toks.map((t) => t.w).join(" ");
          return {
            kind: "tap", key: line, max: 1, text: want === "s" ? "Markiere das <b>Subjekt</b> (Wer oder was?)" : "Markiere das <b>Prädikat</b> (Was tut …?)",
            words: toks.map((t) => ({ w: t.w })), answer: toks.map((t, i) => (t[want] ? i : -1)).filter((i) => i >= 0),
            label: `${sentence} – ${want === "s" ? "Subjekt" : "Prädikat"}: ${toks.filter((t) => t[want]).map((t) => t.w).join(" ")}`, say: sentence,
          };
        });
        return { title: "Satzglieder: Subjekt und Prädikat", en: "Subject and predicate", instruction: "Tippe die Wörter an. · Tap the words.", items };
      },

      opposite(n) {
        const pick = fresh("opposite", OPPOSITES, n, (o) => o.w);
        const kindOfWord = (w) => (/^[A-ZÄÖÜ]/.test(w) ? "n" : /en$/.test(w) && w.length > 4 ? "v" : "a");
        const items = pick.map((o) => {
          const kind = kindOfWord(o.w);
          const others = OPPOSITES.filter((x) => x.w !== o.w && !o.o.includes(x.w) && kindOfWord(x.w) === kind).map((x) => x.w);
          const opts = shuffle(Array.from(new Set(others))).slice(0, 2);
          return choice(`Das Gegenteil von <b>${esc(o.w)}</b> ist …`, [o.o[0], ...opts], o.o[0], { key: o.w, label: `${o.w} ↔ ${o.o[0]}`, say: `${o.w}, ${o.o[0]}`, also: o.o });
        });
        return { title: "Gegenteile", en: "Opposites", instruction: "Finde das Gegenteil. · Find the opposite.", items };
      },

      compound(n, k) {
        const pick = fresh("compound", COMPOUNDS.filter(forClass(k)), n, (c) => c.c);
        const items = pick.map((c) => {
          const [art, word] = [c.c.split(" ")[0], c.c.split(" ").slice(1).join(" ")];
          return input(`${c.a} + ${c.b} = ${B} ${B}`, [art, word], { key: c.c, show: `${c.a} + ${c.b} = ${c.c}`, label: `${c.a} + ${c.b} = ${c.c}`, say: c.c, caps: true });
        });
        return { title: "Zusammengesetzte Nomen", en: "Compound nouns", instruction: "Setze die Nomen zusammen und schreibe den Artikel dazu. Tipp: Das letzte Wort bestimmt den Artikel. · Join the nouns and add the article.", items };
      },

      abc(n, k) {
        const nouns = schoolNouns();
        const items = [];
        for (let tries = 0; items.length < n && tries < 200; tries++) {
          const size = k >= 4 ? 5 : 4;
          let set;
          if (k >= 4 && rnd(2)) { // same first letter: look at the second letter
            const letter = rand(nouns).noun[0];
            set = shuffle(nouns.filter((e) => e.noun[0] === letter)).slice(0, size);
          } else set = shuffle(nouns.slice()).slice(0, size);
          const ws = Array.from(new Set(set.map((e) => e.noun)));
          if (ws.length < size) continue;
          const sorted = ws.slice().sort(collator.compare);
          if (sorted.some((w, i) => i && collator.compare(w, sorted[i - 1]) === 0)) continue;
          items.push({ kind: "order", key: ws.join(","), words: ws, answer: sorted, text: "Tippe die Wörter nach dem ABC an. · Tap the words in ABC order.", label: sorted.join(", "), say: sorted.join(", ") });
        }
        return { title: "Nach dem ABC ordnen", en: "Alphabetical order", instruction: "Welches Wort kommt zuerst im ABC? Tippe die Wörter der Reihe nach an. · Tap the words in alphabetical order.", items };
      },

      syllable(n) {
        const items = [];
        const pick = fresh("syllable", schoolNouns(), n * 3, keyOf);
        for (const e of pick) {
          if (items.length >= n) break;
          const parts = syllablesOf(e.noun).map((p) => p.replace(/-$/, "")).filter(Boolean);
          if (!parts.length || parts.length > 5 || parts.join("") !== e.noun) continue;
          // Mix short and long words a little.
          if (parts.length === 1 && items.filter((x) => x.answer === "1").length >= 1) continue;
          items.push(fixedChoice(`<b class="ex-big">${esc(e.noun)}</b>`, ["1", "2", "3", "4", "5"], String(parts.length), { key: keyOf(e), label: `${parts.join("·")} (${parts.length})`, say: e.noun, sylls: parts.join(" · ") }));
        }
        return { title: "Silben", en: "Syllables", instruction: "Wie viele Silben hat das Wort? Klatsche mit! · How many syllables? Clap along!", items };
      },

      spelling(n, k) {
        const RULES = [
          [/ie/, "i"], [/([^aeiouäöüe])i([^aeiouäöüe]{1,2})([^e]|$)/, "$1ie$2$3"], [/ck/, "k"], [/([aeiouäöü])k/, "$1ck"],
          [/tz/, "z"], [/([aeiouäöü])z/, "$1tz"], [/ß/, "ss"], [/ss/, "ß"], [/(ll|mm|nn|pp|tt|ff|rr)/, (m) => m[0]],
          [/([aeiouäöü])([lmnpt])([aeiouäöü])/, "$1$2$2$3"], [/äu/, "eu"], [/eu/, "äu"], [/ä/, "e"], [/([aeiouäöü])h(?![aeiou])/, "$1"],
          [/([aou])([lmnr])(?![lmnr])(?=[^aeiouäöü])/, "$1h$2"], [/d$/, "t"], [/([^t])t$/, "$1d"], [/g$/, "k"], [/b$/, "p"],
          [/^V/, "F"], [/^v/, "f"], [/^F/, "V"], [/^([Ss])p/, "$1chp"], [/^([Ss])t/, "$1cht"], [/chs/, "x"], [/x/, "ks"],
          [/qu/, "kw"], [/pf/, "f"], [/ei/, "ai"], [/eu/, "oi"], [/aa|ee|oo/, (m) => m[0]],
        ];
        const pool = schoolNouns().map((e) => ({ w: e.noun, show: (x) => `${e.article} ${x}`, key: keyOf(e) }))
          .concat(VERBS.filter(forClass(k)).map((v) => ({ w: v.inf, show: (x) => x, key: v.inf })))
          .concat(ADJ.filter(forClass(k)).map((a) => ({ w: a.pos, show: (x) => x, key: a.pos })));
        const items = [];
        for (const it of fresh("spelling", pool, n * 12, (x) => x.key)) {
          if (items.length >= n) break;
          const wrong = shuffle(Array.from(new Set(RULES.map(([re, r]) => it.w.replace(re, r)))).filter((x) => x !== it.w && x.length > 1 && !known(x)));
          if (wrong.length < 2) continue;
          const right = it.show(it.w);
          items.push(choice("Welches Wort ist richtig geschrieben? · Which spelling is right?", [right, it.show(wrong[0]), it.show(wrong[1])], right, { key: it.key, label: right, say: right }));
        }
        return { title: "Rechtschreibung", en: "Spelling", instruction: "Nur ein Wort ist richtig geschrieben. Welches? · Only one spelling is right.", items };
      },

      capital(n, k) {
        const pool = DICTATION[3].concat(k >= 4 ? DICTATION[4] : []).filter((s) => words(s).length <= 11);
        const pick = fresh("capital", pool, Math.max(2, Math.round(n / 2)));
        const items = pick.map((s) => {
          const ws = words(s);
          return {
            kind: "tap", key: s, max: 2, caps: true, text: "Welche Wörter schreibt man groß? Tippe sie an. · Which words start with a capital letter?",
            words: ws.map((w) => ({ w: w.toLowerCase(), up: cap(w.toLowerCase()) })),
            answer: ws.map((w, i) => (/^[A-ZÄÖÜ]/.test(w) ? i : -1)).filter((i) => i >= 0), label: s, say: s,
          };
        });
        return { title: "Groß- und Kleinschreibung", en: "Capital letters", instruction: "Satzanfänge und Nomen schreibt man groß. · Sentence starts and nouns get a capital letter.", items, pts: 2 };
      },

      punct(n) {
        const byMark = { ".": [], "?": [], "!": [] };
        PUNCT.forEach((s) => byMark[s.slice(-1)] && byMark[s.slice(-1)].push(s));
        const pick = [];
        const marks = shuffle([".", "?", "!", ".", "?", "!", ".", "?"]);
        for (let i = 0; i < n; i++) {
          const m = marks[i % marks.length];
          const s = fresh("punct", byMark[m].filter((x) => !pick.includes(x)), 1)[0];
          if (s) pick.push(s);
        }
        const items = pick.map((s) => fixedChoice(`${esc(s.slice(0, -1))} <span class="cq-blank">_</span>`, [".", "?", "!"], s.slice(-1), { key: s, label: s, say: s }));
        return { title: "Satzzeichen", en: "Punctuation", instruction: "Welches Satzzeichen fehlt: Punkt, Fragezeichen oder Ausrufezeichen? · Which mark is missing?", items };
      },

      reading(n, k) {
        const texts = READING.filter((t) => t.k === k);
        const t = fresh("reading", texts.length ? texts : READING, 1, (x) => x.title)[0];
        if (!t) return null;
        const qs = shuffle(t.q.slice()).slice(0, n);
        const items = qs.map((q) => {
          if (q.startsWith("RF:")) {
            const [stmt, rf] = q.slice(3).split("|");
            return fixedChoice(esc(stmt), ["richtig", "falsch"], rf === "r" ? "richtig" : "falsch", { label: `${stmt} → ${rf === "r" ? "richtig" : "falsch"}` });
          }
          const [question, ...opts] = q.split("|");
          const right = opts.find((o) => o.startsWith("*")).slice(1);
          return choice(esc(question), opts.map((o) => o.replace(/^\*/, "")), right, { label: `${question} → ${right}` });
        });
        return { title: `Lesen: „${t.title}“`, en: "Reading", instruction: "Lies den Text genau. Beantworte dann die Fragen. · Read the text, then answer the questions.", passage: t.text, passageTitle: t.title, key: t.title, items };
      },

      dictation(n, k) {
        const pick = fresh("dictation", DICTATION[k] || DICTATION[3], n);
        const items = pick.map((s) => ({ kind: "dict", key: s, max: 3, target: s, label: s, say: s }));
        return { title: "Diktat", en: "Dictation", instruction: "Hör dir jeden Satz an und schreibe ihn genau auf. Achte auf Großschreibung und Satzzeichen. · Listen and write each sentence.", items, pts: 3 };
      },
    };

    // ---------- state & UI ----------
    const el = {
      setup: $("#exSetup"), klasse: $$("#exClass .chip"), len: $("#exLen"), topics: $("#exTopics"), start: $("#exStart"), history: $("#exHistory"),
      paper: $("#exPaper"), head: $("#exHead"), tasks: $("#exTasks"), submit: $("#exSubmit"), result: $("#exResult"),
      keys: $("#exKeys"), print: $("#exPrint"), quit: $("#exQuit"), foot: $("#exFoot"),
    };
    const settings = store.get(KEY, {});
    let klasse = settings.klasse === 4 ? 4 : 3;
    if (LENGTHS[settings.len]) el.len.value = settings.len;
    let chosen = new Set(Array.isArray(settings.topics) ? settings.topics.filter((t) => TOPIC[t]) : []);
    let current = null; // { tasks, klasse, started, graded, active, last }
    let lastInput = null;

    const save = () => store.set(KEY, { klasse, len: el.len.value, topics: [...chosen] });
    function randomTopics() {
      const avail = TOPICS.filter((t) => (t.from || 3) <= klasse);
      // Always one of reading / dictation, then a mix of grammar, words and spelling.
      const lit = rand(["reading", "dictation"]);
      const rest = shuffle(avail.filter((t) => !["reading", "dictation"].includes(t.id)).map((t) => t.id)).slice(0, 5);
      return new Set([lit, ...rest]);
    }
    if (!chosen.size) chosen = randomTopics();

    function renderTopics() {
      el.topics.innerHTML = TOPICS.map((t) => `<button class="chip${chosen.has(t.id) ? " active" : ""}" data-topic="${t.id}">${t.icon} ${esc(t.de)} <small>${esc(t.en)}${t.from === 4 ? " · Kl. 4" : ""}</small></button>`).join("");
      el.klasse.forEach((c) => c.classList.toggle("active", Number(c.dataset.k) === klasse));
      el.start.disabled = !chosen.size;
    }
    el.topics.addEventListener("click", (ev) => {
      const c = ev.target.closest("[data-topic]");
      if (!c) return;
      const id = c.dataset.topic;
      if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
      save(); renderTopics();
    });
    $$("#exPresets [data-preset]").forEach((b) => b.addEventListener("click", () => {
      const p = b.dataset.preset;
      chosen = p === "mix" ? randomTopics()
        : p === "all" ? new Set(TOPICS.map((t) => t.id))
        : p === "none" ? new Set()
        : new Set(TOPICS.filter((t) => t.group.includes(p)).map((t) => t.id));
      save(); renderTopics();
    }));
    el.klasse.forEach((c) => c.addEventListener("click", () => { klasse = Number(c.dataset.k); save(); renderTopics(); }));
    el.len.addEventListener("change", save);

    // ---------- build a test ----------
    function build() {
      const L = LENGTHS[el.len.value] || LENGTHS.normal;
      const order = TOPICS.map((t) => t.id).filter((id) => chosen.has(id));
      const tasks = [];
      for (const id of order) {
        const n = id === "dictation" ? L.dict : id === "reading" ? L.read : L.n;
        const task = GEN[id](n, klasse);
        if (!task || !task.items.length) continue;
        task.topic = id;
        task.items.forEach((it) => { it.max = it.max || task.pts || 1; it.state = it.kind === "tap" ? new Set() : it.kind === "order" ? [] : null; });
        tasks.push(task);
        markSeen(id, task.key ? [task.key] : task.items.map((it) => it.key).filter(Boolean));
      }
      return tasks;
    }

    function itemHtml(it, t, i) {
      const id = `data-t="${t}" data-i="${i}"`;
      const letter = String.fromCharCode(97 + i) + ")";
      let body = "";
      if (it.kind === "input") {
        const segs = it.text.split(BLANK);
        body = `<p class="ex-q">${segs.map((s, b) => esc(s) + (b < segs.length - 1 ? blankHtml(it, b) : "")).join("")}${it.hint ? ` <span class="ex-hint">(${esc(it.hint)})</span>` : ""}${it.tag ? ` <span class="ex-tag" title="unregelmäßig · irregular">${it.tag}</span>` : ""}</p>`;
      } else if (it.kind === "choice") {
        body = `<p class="ex-q">${it.text}</p><div class="ex-opts${it.artBtns ? " ex-art" : ""}">${it.options.map((o) => `<button type="button" class="ex-opt${it.artBtns ? " c-" + o : ""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
      } else if (it.kind === "tap") {
        body = `<p class="ex-q ex-small">${it.text}</p><p class="ex-words">${it.words.map((w, j) => `<button type="button" class="ex-word" data-w="${j}">${esc(w.w)}</button>`).join(" ")}</p>`;
      } else if (it.kind === "order") {
        body = `<p class="ex-words">${it.words.map((w, j) => `<button type="button" class="ex-word ex-ord" data-w="${j}"><span class="ex-num"></span>${esc(w)}</button>`).join(" ")}</p><p class="ex-seq muted"></p>`;
      } else if (it.kind === "dict") {
        body = `<div class="ex-dict-row"><button type="button" class="btn ex-play" data-play="normal" title="Satz anhören · Listen">🔊 Satz ${i + 1}</button>
          <button type="button" class="btn ex-play" data-play="slow" title="Langsam · Slowly">🐢</button>
          <button type="button" class="btn ex-play" data-play="parts" title="In Teilen · In parts">✂️ in Teilen</button></div>
          <textarea class="ex-in ex-dict" rows="2" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Schreibe den Satz hier · Write the sentence here"></textarea>`;
      }
      return `<li class="ex-item" ${id}><span class="ex-letter">${letter}</span><div class="ex-body">${body}<div class="ex-fix" hidden></div></div></li>`;
    }
    function blankHtml(it, b) {
      const len = Math.max(4, ...it.answers[b].map((a) => a.length)) + 1;
      const capsOn = it.caps && /^[A-ZÄÖÜ]/.test(it.answers[b][0]);
      return `<input class="ex-in" data-b="${b}" style="width:${len + 1}ch" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="${capsOn ? "words" : "off"}" aria-label="Lücke · gap">`;
    }

    function render() {
      const today = new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      const name = (store.get("artikel.reportProfile", {}).name || "").trim();
      const total = current.tasks.reduce((s, t) => s + t.items.reduce((a, it) => a + it.max, 0), 0);
      el.head.innerHTML = `<h2>📝 Deutsch-Probe · Klasse ${current.klasse}</h2>
        <p class="ex-meta"><span>Name: <b>${esc(name || "____________")}</b></span><span>${esc(today)}</span><span>${current.tasks.length} Aufgaben · ${total} Punkte</span></p>`;
      el.tasks.innerHTML = current.tasks.map((t, ti) => {
        const pts = t.items.reduce((a, it) => a + it.max, 0);
        const passage = t.passage ? `<div class="ex-passage"><h4>${esc(t.passageTitle)}</h4>${t.passage.split("\n").map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : "";
        return `<section class="card ex-task" data-task="${ti}">
          <h3><span class="ex-no">Aufgabe ${ti + 1}</span> ${esc(t.title)} <small class="en">${esc(t.en)}</small><span class="ex-pts" data-pts="${ti}">/ ${pts} P.</span></h3>
          <p class="ex-instr">${esc(t.instruction)}</p>${passage}
          <ol class="ex-items">${t.items.map((it, i) => itemHtml(it, ti, i)).join("")}</ol></section>`;
      }).join("");
      el.result.hidden = true;
      el.foot.hidden = false;
      el.submit.disabled = false;
    }

    function start() {
      if (!chosen.size) { toast("Bitte mindestens ein Thema wählen · Please choose at least one topic"); return; }
      save();
      const tasks = build();
      if (!tasks.length) { toast("Keine Aufgaben gefunden · No tasks found"); return; }
      current = { tasks, klasse, started: Date.now(), graded: false, active: 0, last: Date.now() };
      el.setup.hidden = true;
      el.paper.hidden = false;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      const first = el.tasks.querySelector(".ex-in");
      if (first && !matchMedia("(pointer: coarse)").matches) first.focus({ preventScroll: true });
    }
    el.start.addEventListener("click", start);

    function activity() {
      if (!current || current.graded) return;
      const now = Date.now();
      current.active += Math.min(now - current.last, 60 * 1000);
      current.last = now;
    }
    const itemOf = (node) => {
      const li = node.closest(".ex-item");
      return li && current ? { li, it: current.tasks[li.dataset.t].items[li.dataset.i] } : {};
    };

    // ---------- answering ----------
    el.tasks.addEventListener("click", (ev) => {
      if (!current) return;
      const { li, it } = itemOf(ev.target);
      if (!it) return;
      const play = ev.target.closest("[data-play]");
      if (play) { dictate(it.target, play.dataset.play, play); return; }
      if (current.graded) {
        const say = ev.target.closest(".ex-fix");
        if (say && it.say) speak(it.say, say, { sentence: true });
        return;
      }
      activity();
      const opt = ev.target.closest(".ex-opt");
      if (opt) {
        it.state = opt.dataset.o;
        li.querySelectorAll(".ex-opt").forEach((b) => b.classList.toggle("sel", b === opt));
        return;
      }
      const w = ev.target.closest(".ex-word");
      if (!w) return;
      const j = Number(w.dataset.w);
      if (it.kind === "tap") {
        if (it.state.has(j)) it.state.delete(j); else it.state.add(j);
        w.classList.toggle("sel", it.state.has(j));
        if (it.caps) w.textContent = it.state.has(j) ? it.words[j].up : it.words[j].w;
      } else if (it.kind === "order") {
        const word = it.words[j];
        const at = it.state.indexOf(word);
        if (at >= 0) it.state.splice(at, 1); else it.state.push(word);
        li.querySelectorAll(".ex-ord").forEach((b) => {
          const k = it.state.indexOf(it.words[b.dataset.w]);
          b.classList.toggle("sel", k >= 0);
          b.querySelector(".ex-num").textContent = k >= 0 ? k + 1 : "";
        });
        li.querySelector(".ex-seq").textContent = it.state.join(" → ");
      }
    });
    el.tasks.addEventListener("input", activity);
    el.tasks.addEventListener("focusin", (ev) => { if (ev.target.matches(".ex-in")) lastInput = ev.target; });
    // Enter jumps to the next gap.
    el.tasks.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" || !ev.target.matches("input.ex-in, textarea.ex-in")) return;
      ev.preventDefault();
      const all = $$("#exTasks .ex-in");
      const next = all[all.indexOf(ev.target) + 1];
      if (next) next.focus(); else el.submit.focus();
    });
    // Letters that are hard to type on some keyboards.
    el.keys.addEventListener("pointerdown", (ev) => ev.preventDefault()); // keep the focus in the input
    el.keys.addEventListener("click", (ev) => {
      const k = ev.target.closest("[data-key]");
      if (!k || !lastInput || current?.graded) return;
      const inp = lastInput;
      const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length;
      inp.setRangeText(k.dataset.key, s, e, "end");
      inp.focus();
      activity();
    });

    // Dictation: whole sentence, slowly, or in short parts with pauses.
    async function dictate(text, how, btn) {
      if (!checkVoices()) return;
      speakToken++;
      const token = speakToken;
      speechSynthesis.cancel();
      markSpeaking(btn);
      if (how === "parts") {
        const ws = words(text);
        const chunks = [];
        for (let i = 0; i < ws.length; i += 3) chunks.push(ws.slice(i, i + 3).join(" "));
        for (const c of chunks) {
          if (token !== speakToken) return;
          await utter(c, 0.7);
          await sleep(slowToggle.checked ? 2600 : 1800);
        }
      } else {
        await utter(text, how === "slow" ? 0.6 : slowToggle.checked ? 0.7 : 0.9);
      }
      if (token === speakToken) markSpeaking(null);
    }

    // ---------- grading ----------
    const TOKEN_RE = /[A-Za-zÄÖÜäöüßẞ0-9-]+|[^\sA-Za-zÄÖÜäöüßẞ0-9-]/g;
    // Word-by-word comparison of a dictation: returns the number of mistakes and the corrected text.
    function diffDictation(target, given) {
      const a = norm(target).match(TOKEN_RE) || [], b = norm(given).match(TOKEN_RE) || [];
      const m = a.length, n = b.length;
      const d = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      const out = [];
      let i = m, j = n;
      while (i > 0 || j > 0) {
        if (i && j && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
          out.push(a[i - 1] === b[j - 1] ? { t: a[i - 1] } : { t: a[i - 1], was: b[j - 1] }); i--; j--;
        } else if (i && d[i][j] === d[i - 1][j] + 1) { out.push({ t: a[i - 1], missing: true }); i--; }
        else { out.push({ extra: b[j - 1] }); j--; }
      }
      out.reverse();
      const html = out.map((x) => {
        const p = /^[^\wÄÖÜäöüß]$/.test(x.extra || x.was || x.t) ? "" : " "; // no space before . , ! ?
        if (x.extra) return `${p}<s class="ex-bad">${esc(x.extra)}</s>`;
        if (x.missing) return `${p}<b class="ex-miss">${esc(x.t)}</b>`;
        if (x.was) return `${p}<s class="ex-bad">${esc(x.was)}</s><b class="ex-miss">${esc(x.t)}</b>`;
        return p + esc(x.t);
      }).join("").trim();
      return { errors: d[m][n], html };
    }

    function grade(it, li) {
      let pts = 0, fix = "";
      if (it.kind === "input") {
        const ins = Array.from(li.querySelectorAll("input.ex-in"));
        let all = true;
        ins.forEach((inp, b) => {
          const ok = it.answers[b].some((a) => norm(a) === norm(inp.value));
          inp.classList.add(ok ? "ok" : "bad");
          if (!ok) all = false;
        });
        pts = all ? 1 : 0;
        if (!all) fix = `✔ ${esc(it.show)}`;
      } else if (it.kind === "choice") {
        const ok = it.state === it.answer || (it.also && it.also.includes(it.state));
        pts = ok ? 1 : 0;
        li.querySelectorAll(".ex-opt").forEach((b) => {
          if (b.dataset.o === it.answer) b.classList.add("right");
          else if (b.dataset.o === it.state) b.classList.add("wrong");
        });
        if (!ok) fix = it.state == null ? `✔ ${esc(it.answer)}` : "";
        if (it.sylls) fix = `◡ ${esc(it.sylls)}`;
      } else if (it.kind === "tap") {
        const want = new Set(it.answer);
        let errors = 0;
        li.querySelectorAll(".ex-word").forEach((b) => {
          const j = Number(b.dataset.w), sel = it.state.has(j), should = want.has(j);
          if (sel !== should) errors++;
          b.classList.add(should ? (sel ? "right" : "missed") : sel ? "wrong" : "plain");
          if (it.caps) b.textContent = should ? it.words[j].up : it.words[j].w;
        });
        pts = it.max > 1 ? Math.max(0, it.max - errors) : errors ? 0 : 1;
        if (errors) fix = `✔ ${esc(it.label)}`;
      } else if (it.kind === "order") {
        const ok = it.state.length === it.answer.length && it.state.every((w, i) => w === it.answer[i]);
        pts = ok ? 1 : 0;
        if (!ok) fix = `✔ ${esc(it.answer.join(" → "))}`;
      } else if (it.kind === "dict") {
        const ta = li.querySelector("textarea");
        const r = diffDictation(it.target, ta.value);
        pts = Math.max(0, it.max - r.errors);
        ta.readOnly = true;
        fix = r.errors ? `<span class="ex-dfix">${r.html}</span> <small class="muted">(${r.errors} Fehler · ${r.errors === 1 ? "mistake" : "mistakes"})</small>` : "";
      }
      li.classList.add(pts === it.max ? "ok" : pts > 0 ? "part" : "bad");
      const box = li.querySelector(".ex-fix");
      box.innerHTML = (pts === it.max ? `<span class="ex-good">✔ ${pts}/${it.max}</span>` : `<span class="ex-pt">${pts}/${it.max}</span> `) + fix + (it.say ? ` <span class="ex-say" title="Anhören · Listen">🔊</span>` : "");
      box.hidden = false;
      return pts;
    }

    function unanswered() {
      let open = 0;
      for (const li of $$("#exTasks .ex-item")) {
        const { it } = itemOf(li);
        if (it.kind === "input" || it.kind === "dict") { if (Array.from(li.querySelectorAll(".ex-in")).some((x) => !x.value.trim())) open++; }
        else if (it.kind === "choice") { if (it.state == null) open++; }
        else if (it.kind === "order") { if (it.state.length < it.words.length) open++; }
        else if (it.kind === "tap") { if (!it.state.size) open++; }
      }
      return open;
    }

    function submit() {
      if (!current || current.graded) return;
      const open = unanswered();
      if (open && !confirm(`Noch ${open} ${open === 1 ? "Aufgabe" : "Aufgaben"} ohne Antwort. Trotzdem abgeben? · ${open} unanswered. Hand in anyway?`)) return;
      activity();
      current.graded = true;
      speechSynthesis.cancel();
      let got = 0, max = 0, n = 0, c = 0;
      const mistakes = [];
      const perTask = [];
      current.tasks.forEach((t, ti) => {
        let tp = 0, tm = 0;
        t.items.forEach((it, i) => {
          const li = el.tasks.querySelector(`.ex-item[data-t="${ti}"][data-i="${i}"]`);
          const p = grade(it, li);
          tp += p; tm += it.max; n++;
          if (p === it.max) c++; else if (it.label) mistakes.push(it.label);
        });
        el.tasks.querySelector(`[data-pts="${ti}"]`).innerHTML = `<b>${tp}</b> / ${tm} P.`;
        perTask.push({ id: t.topic, p: tp, m: tm });
        got += tp; max += tm;
      });
      el.tasks.querySelectorAll("input.ex-in").forEach((x) => { x.readOnly = true; });
      const pct = max ? Math.round((got / max) * 100) : 0;
      const note = noteOf(pct);
      progress.recordBatch("exam", n, c, mistakes, current.active);
      const hist = store.get(EXAM_HISTORY_KEY, []);
      hist.push({ d: Date.now(), k: current.klasse, p: got, m: max, note, min: Math.max(1, Math.round((Date.now() - current.started) / 60000)), topics: perTask });
      store.set(EXAM_HISTORY_KEY, hist.slice(-60));
      const stars = "⭐".repeat(Math.max(1, 6 - note));
      const msg = note <= 1 ? "Hervorragend! Super gemacht! 🎉 · Excellent!" : note === 2 ? "Sehr schön! Weiter so! 👏 · Very nice!" : note === 3 ? "Gut gemacht – übe die roten Aufgaben noch einmal. 💪 · Good – practise the red ones again."
        : note === 4 ? "Geschafft! Mit etwas Übung wird es besser. 🌱 · Done! Practice makes it better." : "Nicht aufgeben – zusammen üben hilft! 🤝 · Don't give up – practise together!";
      el.result.innerHTML = `<div class="ex-score">
          <div class="ex-note n${note}"><span>${note}</span><small>${NOTES[note]} · ${NOTES_EN[note]}</small></div>
          <div><p class="ex-total"><b>${got}</b> von ${max} Punkten · ${pct} %</p><p class="ex-stars">${stars}</p><p>${msg}</p></div>
        </div>
        <div class="table-wrap"><table class="data-table ex-table"><tr><th>Aufgabe · task</th><th>Punkte · points</th></tr>${perTask.map((x, i) => `<tr><td>${i + 1}. ${TOPIC[x.id].icon} ${esc(TOPIC[x.id].de)}</td><td class="${x.p === x.m ? "pct good" : x.p * 2 >= x.m ? "pct ok" : "pct low"}">${x.p} / ${x.m}</td></tr>`).join("")}</table></div>
        <div class="btn-row"><button class="btn primary" data-act="again">🔁 Neue Probe · New test</button><button class="btn" data-act="setup">⚙️ Themen ändern · Change topics</button><button class="btn" data-act="print">🖨 Drucken · Print</button></div>
        <p class="muted">Neue Probe = gleiche Themen, neue Aufgaben. · New test = same topics, new questions.</p>`;
      el.result.hidden = false;
      el.foot.hidden = true;
      el.result.scrollIntoView({ behavior: "smooth", block: "start" });
      if (note <= 2) speak(note === 1 ? "Super! Note eins!" : "Sehr gut gemacht!", null, { sentence: true });
    }
    el.submit.addEventListener("click", submit);
    el.result.addEventListener("click", (ev) => {
      const a = ev.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "again") start();
      else if (a.dataset.act === "setup") showSetup();
      else if (a.dataset.act === "print") printTest();
    });

    function showSetup() {
      current = null;
      el.paper.hidden = true;
      el.setup.hidden = false;
      renderTopics();
      renderHistory();
    }
    el.quit.addEventListener("click", () => {
      if (current && !current.graded && !confirm("Probe abbrechen? Die Antworten gehen verloren. · Stop the test? Your answers will be lost.")) return;
      showSetup();
    });
    function printTest() {
      document.body.classList.add("print-exam");
      window.print();
      setTimeout(() => document.body.classList.remove("print-exam"), 500);
    }
    el.print.addEventListener("click", printTest);

    function renderHistory() {
      const hist = store.get(EXAM_HISTORY_KEY, []).slice(-8).reverse();
      if (!hist.length) { el.history.innerHTML = ""; return; }
      el.history.innerHTML = `<h3>🏅 Letzte Proben <small class="en">Recent tests</small></h3>
        <div class="table-wrap"><table class="data-table ex-table"><tr><th>Datum · date</th><th>Klasse</th><th>Themen · topics</th><th>Punkte</th><th>Note</th></tr>
        ${hist.map((h) => `<tr><td>${esc(new Date(h.d).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" }))}</td><td>${h.k}</td>
          <td>${(h.topics || []).map((t) => (TOPIC[t.id] ? `<span title="${esc(TOPIC[t.id].de)}: ${t.p}/${t.m}">${TOPIC[t.id].icon}</span>` : "")).join(" ")}</td>
          <td>${h.p} / ${h.m}</td><td><b class="ex-note-s n${h.note}">${h.note}</b></td></tr>`).join("")}</table></div>`;
    }

    renderTopics();
    renderHistory();
    return { show: () => { if (!current) renderHistory(); }, GEN, VERBS, ADJ };
  })();

  /* ------------------------------------------------------------------ */
  /* Excel upload                                                        */
  /* ------------------------------------------------------------------ */

  const upload = (() => {
    const el = {
      template: $("#downloadTemplate"), drop: $("#dropzone"), file: $("#fileInput"),
      preview: $("#uploadPreview"), summary: $("#uploadSummary"), table: $("#uploadTable"),
      confirm: $("#uploadConfirm"), cancel: $("#uploadCancel"),
      customTable: $("#customTable"), customCount: $("#customCount"),
      exportBtn: $("#exportCustom"), clearBtn: $("#clearCustom"),
    };
    let pending = [];

    const HEADERS = ["Article", "Noun", "English", "Category", "Picture", "Plural"];
    const COLUMN_PATTERNS = {
      article: /^(article|artikel|art\.?|genus|gender|geschlecht)$/i,
      noun: /^(noun|nomen|substantiv|wort|word|german|deutsch|name)$/i,
      english: /^(english|englisch|meaning|bedeutung|translation|übersetzung|uebersetzung)$/i,
      category: /^(category|kategorie|thema|topic|gruppe|group)$/i,
      picture: /^(picture|bild|emoji|image|foto|photo|icon)$/i,
      plural: /^(plural|mehrzahl|pl\.?)$/i,
    };
    const ARTICLE_ALIASES = {
      der: "der", m: "der", maskulin: "der", masculine: "der", r: "der",
      die: "die", f: "die", feminin: "die", feminine: "die", e: "die",
      das: "das", n: "das", neutrum: "das", neuter: "das", s: "das",
    };

    function checkLib() {
      if (window.XLSX) return true;
      toast("Excel library could not be loaded (vendor/xlsx.full.min.js missing).", 4000);
      return false;
    }

    function autoWidth(ws, rows) {
      ws["!cols"] = rows[0].map((_, i) => ({ wch: Math.min(60, Math.max(10, ...rows.map((r) => String(r[i] ?? "").length + 2))) }));
    }

    function downloadTemplate() {
      if (!checkLib()) return;
      const rows = [
        HEADERS,
        ["der", "Tintenkiller", "ink eraser", "Schule & Lernen", "🖊️", "Tintenkiller"],
        ["die", "Hängebrücke", "suspension bridge", DEFAULT_CUSTOM_CATEGORY, "🌉", "Hängebrücken"],
        ["das", "Fahrradschloss", "bike lock", "Verkehr & Fahrzeuge", "🔒", "Fahrradschlösser"],
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      autoWidth(ws, rows);
      XLSX.utils.book_append_sheet(wb, ws, "Nouns");

      const help = [
        ["Anleitung / Instructions"],
        [""],
        ["1. Fill in the 'Nouns' sheet – one noun per row. Replace or delete the example rows."],
        ["2. Article: der, die or das (m / f / n also accepted)."],
        ["3. Noun: the German noun without article, e.g. Hund. (\"der Hund\" in the Noun column also works.)"],
        ["4. English: optional meaning, shown as a hint in the game."],
        ["5. Category: optional. Use an existing category (see sheet 'Categories') or type a new one."],
        [`   Empty category → "${DEFAULT_CUSTOM_CATEGORY}".`],
        ["6. Picture: optional. An emoji (e.g. 🐶) or an image link starting with https://. Empty → built-in picture if there is one."],
        ["7. Plural: optional, e.g. Hunde (without \"die\"). Empty → built-in plural if the noun is known."],
        ["   Keep the header row (Article | Noun | English | Category | Picture | Plural)."],
        ["7. Save as .xlsx and upload it in the 'Hinzufügen' tab."],
      ];
      const wsHelp = XLSX.utils.aoa_to_sheet(help);
      wsHelp["!cols"] = [{ wch: 95 }];
      XLSX.utils.book_append_sheet(wb, wsHelp, "Instructions");

      const catRows = [["Category", "Words"], ...categories.map((c) => [c.name, allEntries.filter((e) => e.category === c.name).length])];
      const wsCats = XLSX.utils.aoa_to_sheet(catRows);
      autoWidth(wsCats, catRows);
      XLSX.utils.book_append_sheet(wb, wsCats, "Categories");

      XLSX.writeFile(wb, "artikel-vorlage.xlsx");
    }

    function detectColumns(rows) {
      for (let r = 0; r < Math.min(rows.length, 10); r++) {
        const cols = {};
        rows[r].forEach((cell, i) => {
          const v = String(cell).trim();
          for (const [field, re] of Object.entries(COLUMN_PATTERNS)) {
            if (cols[field] === undefined && re.test(v)) cols[field] = i;
          }
        });
        if (cols.noun !== undefined) return { headerRow: r, cols };
      }
      // No header found: assume template column order.
      return { headerRow: -1, cols: { article: 0, noun: 1, english: 2, category: 3, picture: 4, plural: 5 } };
    }

    function normalizeRow(row, cols) {
      const cell = (i) => (i === undefined ? "" : String(row[i] ?? "").trim());
      let article = cell(cols.article).toLowerCase();
      let noun = cell(cols.noun).replace(/\s+/g, " ");
      const english = cell(cols.english);
      const category = cell(cols.category) || DEFAULT_CUSTOM_CATEGORY;
      const picture = cell(cols.picture);
      const plural = cell(cols.plural).replace(/^die\s+/i, "");

      // Accept "der Hund" in the noun column.
      const m = noun.match(/^(der|die|das)\s+(.+)$/i);
      if (m) { if (!article) article = m[1].toLowerCase(); noun = m[2]; }
      article = ARTICLE_ALIASES[article.replace(/\.$/, "")] || article;
      if (noun) noun = noun.charAt(0).toLocaleUpperCase("de") + noun.slice(1);
      return { article, noun, english, category, picture, plural };
    }

    function analyze(rows) {
      const { headerRow, cols } = detectColumns(rows);
      const existing = new Set(allEntries.map((e) => `${keyOf(e)}|${e.category}`));
      const inFile = new Set();
      const result = [];
      rows.slice(headerRow + 1).forEach((row, i) => {
        if (!row.some((c) => String(c).trim())) return; // skip empty rows
        const e = normalizeRow(row, cols);
        const line = headerRow + 2 + i;
        let status = "new", note = "";
        if (!e.noun) { status = "err"; note = "Nomen fehlt · noun missing"; }
        else if (!ARTICLES.includes(e.article)) { status = "err"; note = e.article ? `Unbekannter Artikel · unknown article „${e.article}“` : "Artikel fehlt · article missing"; }
        else if (existing.has(`${keyOf(e)}|${e.category}`)) { status = "dup"; note = "Schon vorhanden · already there"; }
        else if (inFile.has(`${keyOf(e)}|${e.category}`)) { status = "dup"; note = "Doppelt in der Datei · twice in file"; }
        else {
          const other = articlesByNoun.get(e.noun.toLowerCase());
          if (other && !other.has(e.article)) note = `Hinweis · note: known as „${[...other].join("/")} ${e.noun}“`;
        }
        if (status === "new") inFile.add(`${keyOf(e)}|${e.category}`);
        result.push({ ...e, status, note, line });
      });
      return result;
    }

    function showPreview(list) {
      pending = list.filter((r) => r.status === "new");
      const counts = { new: 0, dup: 0, err: 0 };
      list.forEach((r) => counts[r.status]++);
      el.summary.innerHTML = `<b>${list.length}</b> rows read: <b class="c-das">${counts.new} new</b>, ${counts.dup} already there, <b class="c-die">${counts.err} with errors</b>.`;
      const label = { new: "✔ neu · new", dup: "• vorhanden · exists", err: "✖ Fehler · error" };
      el.table.innerHTML = `<tr><th>Row</th><th>Bild</th><th>Article</th><th>Noun</th><th>English</th><th>Category</th><th>Status</th></tr>` +
        list.map((r) => `<tr><td>${r.line}</td><td>${picHtml(pictureOf(r), "t-pic")}</td><td class="c-${esc(r.article)}"><b>${esc(r.article)}</b></td><td>${esc(r.noun)}</td>
          <td>${esc(r.english)}</td><td>${esc(r.category)}</td>
          <td class="st-${r.status}">${label[r.status]}${r.note ? ` – ${esc(r.note)}` : ""}</td></tr>`).join("");
      el.confirm.disabled = !pending.length;
      el.confirm.textContent = pending.length ? `✔ ${pending.length} Wörter hinzufügen · Add ${pending.length} words` : "Keine neuen Wörter · No new words";
      el.preview.hidden = false;
    }

    function readFile(file) {
      if (!file || !checkLib()) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const bytes = new Uint8Array(reader.result);
          let wb;
          if (/\.csv$/i.test(file.name)) {
            // Decode CSV ourselves so umlauts survive: UTF-8 first, else Excel's Windows-1252.
            let text;
            try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
            catch { text = new TextDecoder("windows-1252").decode(bytes); }
            wb = XLSX.read(text.replace(/^﻿/, ""), { type: "string" });
          } else {
            wb = XLSX.read(bytes, { type: "array" });
          }
          const sheetName = wb.SheetNames.find((n) => /^(nouns|nomen|wörter|words)$/i.test(n)) || wb.SheetNames[0];
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: "", raw: false });
          if (!rows.length) { toast("Die Datei ist leer. · The file is empty."); return; }
          showPreview(analyze(rows));
        } catch (err) {
          console.error(err);
          toast("Datei konnte nicht gelesen werden. · Could not read the file – please use the template.", 4000);
        }
      };
      reader.readAsArrayBuffer(file);
    }

    function renderCustom() {
      el.customCount.textContent = custom.length ? `(${custom.length})` : "";
      el.exportBtn.disabled = el.clearBtn.disabled = !custom.length;
      el.customTable.innerHTML = custom.length
        ? `<tr><th>Bild</th><th>Article</th><th>Noun</th><th>English</th><th>Category</th><th></th></tr>` +
          custom.map((c, i) => `<tr><td>${picHtml(pictureOf(c), "t-pic")}</td><td class="c-${c.article}"><b>${c.article}</b></td><td>${esc(c.noun)}</td><td>${esc(c.english)}</td>
            <td>${esc(c.category)}</td><td><button data-del="${i}" title="Löschen · Delete">🗑</button></td></tr>`).join("")
        : `<tr><td class="muted">Noch keine eigenen Wörter. · No words added yet – upload an Excel file!</td></tr>`;
    }

    function exportCustom() {
      if (!checkLib() || !custom.length) return;
      const rows = [HEADERS, ...custom.map((c) => [c.article, c.noun, c.english, c.category, c.picture || "", c.plural || ""])];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      autoWidth(ws, rows);
      XLSX.utils.book_append_sheet(wb, ws, "Nouns");
      XLSX.writeFile(wb, "meine-woerter.xlsx");
    }

    function afterChange() {
      store.set(CUSTOM_KEY, custom);
      refreshAll();
    }

    el.template.addEventListener("click", downloadTemplate);
    el.file.addEventListener("change", () => { readFile(el.file.files[0]); el.file.value = ""; });
    ["dragenter", "dragover"].forEach((t) => el.drop.addEventListener(t, (ev) => { ev.preventDefault(); el.drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((t) => el.drop.addEventListener(t, () => el.drop.classList.remove("over")));
    el.drop.addEventListener("drop", (ev) => { ev.preventDefault(); readFile(ev.dataTransfer.files[0]); });
    el.confirm.addEventListener("click", () => {
      custom = custom.concat(pending.map(({ article, noun, english, category, picture, plural }) => ({ article, noun, english, category, picture, plural })));
      toast(`${pending.length} Wörter hinzugefügt! · ${pending.length} words added! 🎉`);
      pending = [];
      el.preview.hidden = true;
      afterChange();
    });
    el.cancel.addEventListener("click", () => { pending = []; el.preview.hidden = true; });
    el.customTable.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-del]");
      if (!btn) return;
      custom.splice(Number(btn.dataset.del), 1);
      afterChange();
    });
    el.exportBtn.addEventListener("click", exportCustom);
    el.clearBtn.addEventListener("click", () => {
      if (!confirm(`Wirklich alle ${custom.length} eigenen Wörter löschen? · Really delete all ${custom.length} added words?`)) return;
      custom = [];
      afterChange();
    });

    return { renderCustom };
  })();

  /* ------------------------------------------------------------------ */
  /* Cursive                                                             */
  /* ------------------------------------------------------------------ */

  const cursiveEl = {
    input: $("#cursiveInput"), font: $("#cursiveFont"), size: $("#cursiveSize"),
    article: $("#cursiveArticle"), lines: $("#cursiveLines"), trace: $("#cursiveTrace"),
    out: $("#cursiveOut"), print: $("#printView"),
  };

  function cursiveText() {
    const text = cursiveEl.input.value.trim();
    if (!text) return { html: "", plain: "", printHtml: "" };
    const alreadyHasArticle = /^(der|die|das)\s/i.test(text);
    const arts = articlesByNoun.get(text.toLowerCase());
    if (cursiveEl.article.checked && !alreadyHasArticle && arts) {
      // Use the spelling from the word list (correct capitalisation).
      const known = allEntries.find((e) => e.noun.toLowerCase() === text.toLowerCase());
      const noun = known ? known.noun : text;
      const list = [...arts];
      const html = list.map((a) => `<span class="art a-${a}">${a}</span> ${sylHtml(noun)}`).join(" / ");
      return { html, plain: list.map((a) => `${a} ${noun}`).join(", "), printHtml: html, picture: known ? pictureOf(known) : "" };
    }
    return { html: sylHtml(text), plain: text, printHtml: sylHtml(text) };
  }

  function renderCursive() {
    const { html, printHtml, picture } = cursiveText();
    const out = cursiveEl.out;
    out.style.fontFamily = `"${cursiveEl.font.value}", cursive`;
    out.style.setProperty("--size", `${cursiveEl.size.value}px`);
    out.classList.toggle("lines", cursiveEl.lines.checked);
    out.classList.add("colored");
    cursiveEl.print.innerHTML = printHtml ? `${picHtml(picture, "print-pic")} Druckschrift · print: ${printHtml}` : "";
    if (!html) { out.innerHTML = `<span class="cursive-line muted" style="font-size:1rem">Gib oben ein Wort ein. · Type a word above.</span>`; return; }
    let lines = `<span class="cursive-line">${html}</span>`;
    if (cursiveEl.trace.checked) {
      lines += `<span class="cursive-line trace">${html}</span>`.repeat(4) + `<span class="cursive-line">&nbsp;</span>`.repeat(2);
    }
    out.innerHTML = lines;
  }

  [cursiveEl.input, cursiveEl.font, cursiveEl.size, cursiveEl.article, cursiveEl.lines, cursiveEl.trace]
    .forEach((x) => x.addEventListener("input", renderCursive));
  $$(".umlauts button").forEach((b) => b.addEventListener("click", () => {
    const inp = cursiveEl.input;
    const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length;
    inp.value = inp.value.slice(0, s) + b.dataset.ch + inp.value.slice(e);
    inp.focus();
    inp.setSelectionRange(s + 1, s + 1);
    renderCursive();
  }));
  $("#cursiveSpeak").addEventListener("click", (ev) => { const t = cursiveText().plain; if (t) speak(t, ev.currentTarget, { sentence: true }); });
  $("#cursiveSpeakSyl").addEventListener("click", (ev) => { const t = cursiveText().plain; if (t) speak(t.split(",")[0], ev.currentTarget, { syllables: true }); });
  $("#cursivePrint").addEventListener("click", () => window.print());

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  function refreshAll() {
    rebuild();
    game.fillCategories();
    browse.refresh();
    dict.refresh();
    upload.renderCustom();
    renderCursive();
  }

  refreshAll();

  /* ------------------------------------------------------------------ */
  /* Donation (behind a simple parent check)                             */
  /* ------------------------------------------------------------------ */

  // Your PayPal.me link. Leave empty to hide the donation button.
  const DONATION_URL = "";

  (() => {
    const btns = [$("#supportBtn"), $("#supportLink")];
    if (!DONATION_URL) return; // not configured yet: keep everything hidden
    btns.forEach((b) => { b.hidden = false; });
    const dlg = $("#supportDialog");
    const q = $("#supportQ"), a = $("#supportA"), msg = $("#supportMsg");
    let answer = 0;
    function open() {
      // A sum that young children can't easily solve, so they don't land on a payment page by accident.
      const x = 6 + Math.floor(Math.random() * 4), y = 6 + Math.floor(Math.random() * 4);
      answer = x * y;
      q.textContent = `${x} × ${y} = ?`;
      a.value = ""; msg.textContent = "";
      $("#supportGate").hidden = false; $("#supportOpen").hidden = true;
      $("#supportPaypal").href = DONATION_URL;
      dlg.showModal();
      a.focus();
    }
    function check() {
      if (Number(a.value.trim()) === answer) { $("#supportGate").hidden = true; $("#supportOpen").hidden = false; }
      else { msg.textContent = "Leider nicht richtig. · Not quite – please ask an adult."; a.select(); }
    }
    btns.forEach((b) => b.addEventListener("click", open));
    $("#supportCheck").addEventListener("click", check);
    a.addEventListener("keydown", (ev) => { if (ev.key === "Enter") check(); });
    $("#supportClose").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); });
  })();

  /* ------------------------------------------------------------------ */
  /* Installable app (PWA)                                               */
  /* ------------------------------------------------------------------ */

  // Offline support: only when served over http(s) – opening index.html as a file still works without it.
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener("statechange", () => {
          // A newer version was downloaded while an older one is running.
          if (sw.state === "activated" && navigator.serviceWorker.controller) {
            toast("Update geladen – beim nächsten Öffnen aktiv · Update ready – active next time you open the app", 6000);
          }
        });
      });
    }).catch((err) => console.warn("Service worker not registered:", err));
  }

  // Chrome on Android offers installing; show our own button for it.
  const installBtn = $("#installBtn");
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    installPrompt = ev;
    installBtn.hidden = false;
  });
  installBtn.addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installBtn.hidden = true;
  });
  window.addEventListener("appinstalled", () => { installBtn.hidden = true; toast("App installiert! 🎉 · App installed!"); });
})();
