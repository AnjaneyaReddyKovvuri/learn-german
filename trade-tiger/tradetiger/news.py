"""German market news from public RSS feeds, plus Google News search per company."""
from __future__ import annotations

import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

import feedparser

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) TradeTiger/1.0"}

# Feeds checked to work in Dec 2026. finanzen.net, FAZ, ariva and boersennews block or dropped RSS.
FEEDS = {
    "tagesschau · Börse": "https://www.tagesschau.de/wirtschaft/finanzen/index~rss2.xml",
    "tagesschau · Wirtschaft": "https://www.tagesschau.de/wirtschaft/index~rss2.xml",
    "Handelsblatt · Finanzen": "https://www.handelsblatt.com/contentexport/feed/finanzen",
    "WirtschaftsWoche · Finanzen": "https://www.wiwo.de/contentexport/feed/rss/finanzen",
    "onvista": "https://www.onvista.de/news/feed/rss.xml?orderBy=datetime",
    "Der Aktionär": "https://www.deraktionaer.de/aktionaer-news.rss",
    "Spiegel · Wirtschaft": "https://www.spiegel.de/wirtschaft/index.rss",
    "NZZ · Finanzen": "https://www.nzz.ch/finanzen.rss",
    "Google News · DAX": "https://news.google.com/rss/search?q=DAX+Aktien&hl=de&gl=DE&ceid=DE:de",
}


def _when(entry) -> datetime | None:
    for key in ("published", "updated"):
        if entry.get(key):
            try:
                dt = parsedate_to_datetime(entry[key])
                return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
            except Exception:
                pass
    return None


def _read(source: str, url: str, limit: int) -> list[dict]:
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=10).read()
    except Exception:
        return []
    out = []
    for e in feedparser.parse(raw).entries[:limit]:
        summary = e.get("summary", "")
        if "<" in summary:  # strip HTML from summaries
            summary = re.sub(r"<[^>]+>", " ", summary)
        out.append({"title": e.get("title", "").strip(), "link": e.get("link"),
                    "summary": " ".join(summary.split())[:400], "source": source,
                    "published": _when(e)})
    return out


def market_news(sources: list[str] | None = None, limit_per_feed: int = 15) -> list[dict]:
    """Latest headlines from all (or the chosen) feeds, newest first."""
    chosen = {k: v for k, v in FEEDS.items() if not sources or k in sources}
    with ThreadPoolExecutor(max_workers=len(chosen) or 1) as pool:
        lists = pool.map(lambda kv: _read(kv[0], kv[1], limit_per_feed), chosen.items())
    items = [i for lst in lists for i in lst]
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)
    return sorted(items, key=lambda i: i["published"] or epoch, reverse=True)


def company_news(company: str, limit: int = 12) -> list[dict]:
    """German-language Google News results for a company's shares."""
    q = urllib.parse.quote(f'"{company}" Aktie')
    url = f"https://news.google.com/rss/search?q={q}&hl=de&gl=DE&ceid=DE:de"
    return _read("Google News", url, limit)
