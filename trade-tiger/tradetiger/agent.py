""""Ask the Tiger": a Claude agent that answers questions about German shares.

Claude gets tools that read the app's own data (prices, metrics, fundamentals, news)
plus Anthropic's web search, and decides which to call. The loop runs here, locally.
"""
from __future__ import annotations

import difflib
import json
from dataclasses import dataclass
from datetime import date
from typing import Callable

import anthropic
import numpy as np
import pandas as pd

from . import analytics, fetch, news, storage
from .config import CLAUDE_EFFORT, CLAUDE_MODEL
from .universe import INDEX_SYMBOLS, INDEXES

MAX_STEPS = 20

PCT_COLS = {"chg_1d", "chg_1w", "chg_1m", "chg_3m", "chg_6m", "chg_1y", "chg_ytd", "cagr_3y",
            "cagr_5y", "vol_1y", "maxdd_1y", "from_52w_high", "from_52w_low", "from_5y_high",
            "upside", "div_yield", "fcf_yield", "profit_margin", "roe", "revenue_growth",
            "earnings_growth", "pos_months_24", "payout_ratio"}

BASIC = ["name", "sector", "indices", "last", "chg_1d", "chg_1m", "chg_1y", "signal"]


@dataclass
class MarketContext:
    metrics: pd.DataFrame       # one row per share (analytics.compute_metrics)
    close: pd.DataFrame         # wide close prices, includes the index symbols
    as_of: date


# ------------------------------------------------------------------ helpers

def _clean(v):
    if isinstance(v, (np.floating, float)):
        return None if np.isnan(v) else round(float(v), 4)
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if isinstance(v, (pd.Timestamp, date)):
        return v.isoformat()[:10]
    return v


def _records(df: pd.DataFrame, cols: list[str]) -> list[dict]:
    cols = [c for c in cols if c in df.columns]
    out = []
    for sym, row in df[cols].iterrows():
        rec = {"symbol": sym}
        for c in cols:
            v = row[c]
            if c in PCT_COLS and isinstance(v, (float, np.floating)) and not np.isnan(v):
                rec[f"{c}_pct"] = round(float(v) * 100, 2)
            else:
                rec[c] = _clean(v)
        out.append(rec)
    return out


def _filter(df: pd.DataFrame, index: str | None, sector: str | None) -> pd.DataFrame:
    if index and index in INDEXES:
        df = df[df[index]]
    if sector:
        df = df[df["sector"].str.contains(sector, case=False, na=False)]
    return df


def resolve(ctx: MarketContext, query: str) -> str | None:
    """'sap', 'SAP.DE', 'Siemens Energy' -> symbol."""
    m = ctx.metrics
    q = query.strip()
    for cand in (q.upper(), q.upper() + ".DE"):
        if cand in m.index:
            return cand
    names = m["name"].str.lower()
    hit = m[names == q.lower()]
    if hit.empty:
        hit = m[names.str.contains(q.lower(), regex=False)]
    if not hit.empty:
        return hit.index[0]
    close = difflib.get_close_matches(q.lower(), names.tolist(), n=1, cutoff=0.6)
    return m.index[names.tolist().index(close[0])] if close else None


# ------------------------------------------------------------------ tools

def t_market_overview(ctx: MarketContext) -> dict:
    m = ctx.metrics
    idx = {}
    for name, sym in INDEX_SYMBOLS.items():
        if sym in ctx.close:
            c = ctx.close[sym].dropna()
            if len(c) > 260:
                idx[name] = {"level": round(c.iloc[-1], 2),
                             **{f"chg_{k}_pct": round((c.iloc[-1] / c.iloc[-1 - n] - 1) * 100, 2)
                                for k, n in analytics.PERIODS.items()}}
    sectors = analytics.sector_summary(m)
    return {
        "as_of": ctx.as_of.isoformat(),
        "indices": idx,
        "breadth": analytics.breadth(m),
        "sectors_median_change": _records(sectors, ["chg_1d", "chg_1w", "chg_1m", "chg_ytd", "shares"]),
        "top_gainers_today": _records(m.nlargest(6, "chg_1d"), BASIC),
        "top_losers_today": _records(m.nsmallest(6, "chg_1d"), BASIC),
    }


SORTABLE = ["chg_1d", "chg_1w", "chg_1m", "chg_3m", "chg_6m", "chg_1y", "chg_ytd", "cagr_3y",
            "cagr_5y", "consistency_score", "rebound_score", "upside", "div_yield", "pe",
            "forward_pe", "pb", "rsi14", "from_52w_high", "from_5y_high", "vol_1y", "sharpe_1y",
            "rel_volume", "market_cap", "maxdd_1y", "profit_margin", "roe", "fcf_yield"]


def t_rank_shares(ctx: MarketContext, metric: str, ascending: bool = False, n: int = 10,
                  index: str | None = None, sector: str | None = None) -> dict:
    if metric not in SORTABLE:
        return {"error": f"unknown metric {metric}; use one of {SORTABLE}"}
    df = _filter(ctx.metrics, index, sector).dropna(subset=[metric])
    df = df.sort_values(metric, ascending=ascending).head(min(n, 50))
    return {"metric": metric, "ascending": ascending, "count": len(df),
            "shares": _records(df, BASIC + [metric, "market_cap"])}


def t_screen_shares(ctx: MarketContext, filters: list[dict], sort_by: str = "market_cap",
                    ascending: bool = False, n: int = 20, index: str | None = None,
                    sector: str | None = None) -> dict:
    df = _filter(ctx.metrics, index, sector)
    ops = {">": "gt", ">=": "ge", "<": "lt", "<=": "le", "==": "eq", "!=": "ne"}
    for f in filters:
        field, op, value = f.get("field"), f.get("op"), f.get("value")
        if field not in df.columns or op not in ops:
            return {"error": f"bad filter {f}; fields: {SORTABLE + ['above_sma200', 'golden_cross']}"}
        if field in PCT_COLS and isinstance(value, (int, float)) and abs(value) > 1.5:
            value = value / 100  # accept percent numbers
        df = df[getattr(df[field], ops[op])(value)]
    if sort_by in df.columns:
        df = df.sort_values(sort_by, ascending=ascending)
    cols = BASIC + [f["field"] for f in filters if f.get("field") in df.columns] + [sort_by]
    return {"matches": len(df), "shares": _records(df.head(min(n, 50)), list(dict.fromkeys(cols)))}


def t_steady_performers(ctx: MarketContext, n: int = 10, index: str | None = None) -> dict:
    df = _filter(ctx.metrics, index, None).sort_values("consistency_score", ascending=False)
    cols = BASIC + ["consistency_score", "is_consistent", "cagr_3y", "sharpe_1y", "pos_months_24",
                    "maxdd_1y", "trend_r2_1y", "above_sma200"]
    return {"method": "score 0-100 = percentile mix of 1y Sharpe (25%), share of up-months over 24m "
                      "(20%), straightness of 1y uptrend R² (20%), 3y CAGR (20%), shallow 1y drawdown "
                      "(10%), low volatility (5%). is_consistent also needs 1y>0, 3y CAGR>0, above 200d.",
            "shares": _records(df.head(min(n, 40)), cols)}


def t_rebound_candidates(ctx: MarketContext, n: int = 10, index: str | None = None) -> dict:
    df = _filter(ctx.metrics, index, None).dropna(subset=["rebound_score"])
    df = df.sort_values("rebound_score", ascending=False)
    cols = BASIC + ["rebound_score", "from_5y_high", "from_52w_low", "upside", "analysts",
                    "rec_key", "profit_margin", "pe", "forward_pe", "rsi14", "rebound_reasons"]
    return {"method": "only shares ≥35% below their 5-year high. Score = 35% quality (profitable, ROE, "
                      "debt, earnings expected to grow, FCF yield) + 35% analysts (target upside, "
                      "rating, needs ≥3 analysts) + 30% turning signals (1m up, above 50d, RSI back "
                      "from oversold, off the 52w low, 20d>50d).",
            "collapsed_total": len(df), "shares": _records(df.head(min(n, 40)), cols)}


def t_share_details(ctx: MarketContext, share: str) -> dict:
    sym = resolve(ctx, share)
    if not sym:
        return {"error": f"no share matching '{share}' in DAX/MDAX/SDAX/TecDAX"}
    r = ctx.metrics.loc[[sym]]
    skip = {"DAX", "MDAX", "SDAX", "TecDAX", "fetched_at"}
    return _records(r, [c for c in r.columns if c not in skip])[0]


def t_price_history(ctx: MarketContext, share: str, period: str = "1y") -> dict:
    sym = resolve(ctx, share) or (share if share in ctx.close else None)
    if not sym:
        return {"error": f"unknown share '{share}'"}
    days = {"1m": 21, "3m": 63, "6m": 126, "1y": 252, "3y": 756, "5y": 1260}.get(period, 252)
    c = ctx.close[sym].dropna().iloc[-days:]
    step = max(1, len(c) // 60)  # at most ~60 points
    pts = c.iloc[::step]
    if pts.index[-1] != c.index[-1]:
        pts = pd.concat([pts, c.iloc[-1:]])
    return {"symbol": sym, "period": period, "start": round(c.iloc[0], 2), "end": round(c.iloc[-1], 2),
            "change_pct": round((c.iloc[-1] / c.iloc[0] - 1) * 100, 2),
            "high": round(c.max(), 2), "low": round(c.min(), 2),
            "closes": {d.date().isoformat(): round(v, 2) for d, v in pts.items()}}


def t_share_news(ctx: MarketContext, share: str) -> dict:
    sym = resolve(ctx, share)
    if not sym:
        return {"error": f"unknown share '{share}'"}
    name = ctx.metrics.at[sym, "name"]
    items = news.company_news(name, 10) + fetch.stock_news(sym, 6)
    return {"symbol": sym, "name": name, "news": [
        {k: _clean(v) if not isinstance(v, str) else v for k, v in i.items()} for i in items]}


def t_market_news(ctx: MarketContext, n: int = 25) -> dict:
    items = news.market_news(limit_per_feed=8)[:min(n, 60)]
    return {"news": [{"title": i["title"], "source": i["source"], "link": i["link"],
                      "published": i["published"].isoformat() if i["published"] else None}
                     for i in items]}


def t_compare_shares(ctx: MarketContext, shares: list[str]) -> dict:
    syms = [s for s in (resolve(ctx, x) for x in shares) if s]
    cols = BASIC + ["chg_ytd", "cagr_3y", "vol_1y", "sharpe_1y", "from_5y_high", "pe", "forward_pe",
                    "div_yield", "upside", "rec_key", "consistency_score", "rebound_score", "market_cap"]
    return {"shares": _records(ctx.metrics.loc[syms], cols)}


def t_watchlist(ctx: MarketContext) -> dict:
    wl = storage.get_watchlist()
    syms = [s for s in wl["symbol"] if s in ctx.metrics.index]
    return {"watchlist": _records(ctx.metrics.loc[syms], BASIC + ["chg_1w", "consistency_score",
                                                                    "rebound_score", "upside"])}


_IDX = {"type": "string", "enum": INDEXES, "description": "Only shares in this index."}
_N = {"type": "integer", "minimum": 1, "maximum": 50}
_SHARE = {"type": "string", "description": "Ticker (SAP, SAP.DE) or company name (Siemens Energy)."}

TOOLS: list[dict] = [
    {"name": "market_overview",
     "description": "Today's German market snapshot: DAX/MDAX/SDAX/TecDAX levels and returns, "
                    "advancers vs decliners, sector moves, top gainers and losers of the day.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "rank_shares",
     "description": "Rank shares by one metric. chg_* are returns (1d=today, 1w, 1m, 3m, 6m, 1y, ytd); "
                    "cagr_3y/5y yearly growth; upside = analyst target vs price; from_5y_high = "
                    "how far below the 5-year high; rel_volume = today's volume vs 20-day average.",
     "input_schema": {"type": "object", "properties": {
         "metric": {"type": "string", "enum": SORTABLE},
         "ascending": {"type": "boolean", "description": "true = lowest first (e.g. biggest losers)."},
         "n": _N, "index": _IDX,
         "sector": {"type": "string", "description": "Sector name or part of it, e.g. Automotive."}},
         "required": ["metric"]}},
    {"name": "screen_shares",
     "description": "Filter shares by several conditions, e.g. pe < 15 and div_yield > 3 (percent "
                    "fields accept percent numbers) and above_sma200 == true.",
     "input_schema": {"type": "object", "properties": {
         "filters": {"type": "array", "items": {"type": "object", "properties": {
             "field": {"type": "string"},
             "op": {"type": "string", "enum": [">", ">=", "<", "<=", "==", "!="]},
             "value": {"type": ["number", "boolean", "string"]}},
             "required": ["field", "op", "value"]}},
         "sort_by": {"type": "string"}, "ascending": {"type": "boolean"}, "n": _N,
         "index": _IDX, "sector": {"type": "string"}},
         "required": ["filters"]}},
    {"name": "steady_performers",
     "description": "Shares that have performed well consistently (steady, smooth uptrend, few "
                    "losing months, shallow drawdowns), with the consistency score.",
     "input_schema": {"type": "object", "properties": {"n": _N, "index": _IDX}}},
    {"name": "rebound_candidates",
     "description": "Shares that collapsed (≥35% below 5-year high) but look healthy and show signs "
                    "of recovery, with the reasons and warnings for each.",
     "input_schema": {"type": "object", "properties": {"n": _N, "index": _IDX}}},
    {"name": "share_details",
     "description": "Everything known about one share: returns, risk, technicals, valuation, "
                    "fundamentals, analyst targets, scores and business summary.",
     "input_schema": {"type": "object", "properties": {"share": _SHARE}, "required": ["share"]}},
    {"name": "price_history",
     "description": "Closing prices of a share or index (^GDAXI DAX, ^MDAXI, ^SDAXI, ^TECDAX) "
                    "over a period, sampled to about 60 points.",
     "input_schema": {"type": "object", "properties": {
         "share": _SHARE, "period": {"type": "string", "enum": ["1m", "3m", "6m", "1y", "3y", "5y"]}},
         "required": ["share"]}},
    {"name": "share_news",
     "description": "Latest news headlines about one company (German Google News + Yahoo Finance).",
     "input_schema": {"type": "object", "properties": {"share": _SHARE}, "required": ["share"]}},
    {"name": "market_news",
     "description": "Latest German market headlines from tagesschau, Handelsblatt, WirtschaftsWoche, "
                    "onvista, Der Aktionär, Spiegel, NZZ and Google News.",
     "input_schema": {"type": "object", "properties": {"n": _N}}},
    {"name": "compare_shares",
     "description": "Side-by-side key numbers for 2-10 shares.",
     "input_schema": {"type": "object", "properties": {
         "shares": {"type": "array", "items": {"type": "string"}, "minItems": 2, "maxItems": 10}},
         "required": ["shares"]}},
    {"name": "watchlist",
     "description": "The user's watchlist with current numbers.",
     "input_schema": {"type": "object", "properties": {}}},
]

HANDLERS: dict[str, Callable[..., dict]] = {
    "market_overview": t_market_overview, "rank_shares": t_rank_shares,
    "screen_shares": t_screen_shares, "steady_performers": t_steady_performers,
    "rebound_candidates": t_rebound_candidates, "share_details": t_share_details,
    "price_history": t_price_history, "share_news": t_share_news, "market_news": t_market_news,
    "compare_shares": t_compare_shares, "watchlist": t_watchlist,
}

WEB_SEARCH = {"type": "web_search_20260318", "name": "web_search", "max_uses": 5,
              "user_location": {"type": "approximate", "country": "DE", "timezone": "Europe/Berlin"}}

SYSTEM = """You are Trade Tiger, an analyst assistant for German shares (DAX, MDAX, SDAX, TecDAX), \
built into the user's share-tracking app.

Your tools read the app's own database: daily Xetra prices from Yahoo Finance (adjusted for \
splits and dividends, about 15 minutes delayed during trading hours), metrics computed from them, \
company fundamentals and analyst targets from Yahoo Finance, and German news feeds. Use them for \
every number you give; never quote a price, return or ratio from memory. Use web_search for what \
the tools don't cover: why a share moved, recent company events, macro news.

How to answer:
- Answer in the language the user writes in (German or English).
- Lead with the answer, then the evidence: a compact markdown table of the relevant shares with \
the numbers that matter (returns in %, price in €), then a few sentences of interpretation.
- "Today" means the latest trading day in the data; say which date that is when it matters.
- For "steady" or "consistently good" questions use steady_performers; for "collapsed but could \
recover" use rebound_candidates, and always show the warnings next to the positives.
- Be candid about risk. A share that fell 60% can fall further; analyst targets are often wrong. \
These are screens on past data, not predictions.
- Close any answer that could inform a buying or selling decision with one short line: this is \
not investment advice.
"""


def _client() -> anthropic.Anthropic:
    return anthropic.Anthropic()


SETUP_HELP = ("Set up Claude API access first: run `ant auth login` in a terminal (browser sign-in "
              "to a Claude Console account), or put `ANTHROPIC_API_KEY=...` in the `.env` file, "
              "then restart the app.")


def explain_error(e: Exception) -> str:
    """A readable message for the chat window."""
    if isinstance(e, anthropic.AuthenticationError):
        return "⚠️ The Claude API rejected the credentials. " + SETUP_HELP
    if isinstance(e, anthropic.PermissionDeniedError):
        return f"⚠️ No permission for model `{CLAUDE_MODEL}` on this account: {e.message}"
    if isinstance(e, anthropic.RateLimitError):
        return "⚠️ Rate limit reached. Wait a minute and ask again."
    if isinstance(e, anthropic.BadRequestError):
        msg = e.message
        if "credit balance" in msg:
            return "⚠️ The Claude Console organization has no API credits left (Console → Billing)."
        return f"⚠️ The API rejected the request: {msg}"
    if isinstance(e, anthropic.APIStatusError):
        return f"⚠️ Claude API error {e.status_code}: {e.message}"
    if isinstance(e, anthropic.APIConnectionError):
        return "⚠️ Could not reach the Claude API. Check the internet connection."
    if "credentials" in str(e).lower() or "api_key" in str(e).lower():
        return "⚠️ No Claude API credentials found. " + SETUP_HELP
    return f"⚠️ {type(e).__name__}: {e}"


def run_tool(ctx: MarketContext, name: str, args: dict) -> tuple[str, bool]:
    fn = HANDLERS.get(name)
    if not fn:
        return json.dumps({"error": f"unknown tool {name}"}), True
    try:
        out = fn(ctx, **(args or {}))
        return json.dumps(out, default=str, ensure_ascii=False), "error" in out
    except TypeError as e:
        return json.dumps({"error": f"bad arguments: {e}"}), True
    except Exception as e:  # report to Claude instead of crashing the chat
        return json.dumps({"error": f"{type(e).__name__}: {e}"}), True


def ask(ctx: MarketContext, messages: list, on_event: Callable[[str], None] = lambda _: None,
        client: anthropic.Anthropic | None = None) -> str:
    """Run one user turn. `messages` already ends with the user's message and is extended
    in place with the assistant turns and tool results (keep it for the next turn).
    Returns the final answer text."""
    client = client or _client()
    system = SYSTEM + f"\nToday is {date.today():%A, %d %B %Y}. Latest trading day in the data: {ctx.as_of:%d.%m.%Y}."
    for _ in range(MAX_STEPS):
        resp = client.beta.messages.create(
            model=CLAUDE_MODEL,
            max_tokens=16000,
            system=system,
            tools=TOOLS + [WEB_SEARCH],
            messages=messages,
            thinking={"type": "adaptive"},
            output_config={"effort": CLAUDE_EFFORT},
            cache_control={"type": "ephemeral"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        messages.append({"role": "assistant", "content": resp.content})
        for b in resp.content:
            if b.type == "server_tool_use" and b.name == "web_search":
                on_event(f"🌐 Web search: {b.input.get('query', '')}")

        if resp.stop_reason == "refusal":
            return "I can't help with that request."
        if resp.stop_reason == "pause_turn":  # long server-side web search: let it continue
            continue
        if resp.stop_reason != "tool_use":
            text = "".join(b.text for b in resp.content if b.type == "text").strip()
            if resp.stop_reason == "max_tokens":
                text += "\n\n_(answer cut off at the length limit)_"
            return text

        results = []
        for b in resp.content:
            if b.type == "tool_use":
                on_event(f"🔧 {b.name}({json.dumps(b.input, ensure_ascii=False)})")
                out, is_error = run_tool(ctx, b.name, b.input)
                results.append({"type": "tool_result", "tool_use_id": b.id, "content": out,
                                "is_error": is_error})
        messages.append({"role": "user", "content": results})
    return "I stopped after too many steps. Try a narrower question."
