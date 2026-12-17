"""Download prices and fundamentals from Yahoo Finance (yfinance) into the database."""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import timedelta
from typing import Callable

import pandas as pd
import yfinance as yf

from . import storage
from .config import HISTORY_YEARS

logging.getLogger("yfinance").setLevel(logging.CRITICAL)

Progress = Callable[[float, str], None]

INFO_FIELDS = {
    "longName": "long_name", "sector": "yf_sector", "industry": "industry",
    "marketCap": "market_cap", "trailingPE": "pe", "forwardPE": "forward_pe",
    "priceToBook": "pb", "dividendRate": "dividend_rate", "payoutRatio": "payout_ratio",
    "profitMargins": "profit_margin", "revenueGrowth": "revenue_growth",
    "earningsGrowth": "earnings_growth", "debtToEquity": "debt_to_equity",
    "returnOnEquity": "roe", "freeCashflow": "free_cashflow", "totalRevenue": "revenue",
    "targetMeanPrice": "target_mean", "targetLowPrice": "target_low",
    "targetHighPrice": "target_high", "recommendationMean": "rec_mean",
    "recommendationKey": "rec_key", "numberOfAnalystOpinions": "analysts",
    "beta": "beta", "trailingEps": "eps", "forwardEps": "forward_eps",
    "currency": "currency", "website": "website", "fullTimeEmployees": "employees",
    "longBusinessSummary": "summary",
}


def _noop(_: float, __: str) -> None:
    pass


def _to_long(raw: pd.DataFrame) -> pd.DataFrame:
    """yf.download output (columns: Price x Ticker) -> long rows."""
    if raw.empty:
        return pd.DataFrame()
    if not isinstance(raw.columns, pd.MultiIndex):
        raise ValueError("expected multi-ticker download")
    long = raw.stack(level="Ticker", future_stack=True).reset_index()
    long.columns = [str(c).lower() for c in long.columns]
    long = long.rename(columns={"ticker": "symbol"})
    return long.dropna(subset=["close"])


def _download(symbols: list[str], **kw) -> pd.DataFrame:
    frames = []
    for i in range(0, len(symbols), 60):  # chunks keep Yahoo happy
        chunk = symbols[i:i + 60]
        raw = yf.download(chunk, auto_adjust=True, progress=False, threads=True,
                          group_by="column", **kw)
        if len(chunk) == 1 and not raw.empty and not isinstance(raw.columns, pd.MultiIndex):
            raw.columns = pd.MultiIndex.from_product([raw.columns, chunk], names=["Price", "Ticker"])
        frames.append(_to_long(raw))
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


def update_prices(symbols: list[str], progress: Progress = _noop) -> int:
    """Fetch full history for new symbols and only the recent days for known ones."""
    known = storage.last_price_dates()
    new = [s for s in symbols if s not in known]
    old = [s for s in symbols if s in known]
    saved = 0
    if new:
        progress(0.1, f"Downloading {HISTORY_YEARS} years of history for {len(new)} symbols…")
        saved += storage.save_prices(_download(new, period=f"{HISTORY_YEARS}y"))
    if old:
        start = min(known[s] for s in old) - timedelta(days=7)
        progress(0.6, f"Updating {len(old)} symbols since {start:%d.%m.%Y}…")
        saved += storage.save_prices(_download(old, start=start.isoformat()))
    progress(1.0, f"Saved {saved:,} price rows.")
    return saved


def _info(symbol: str) -> dict:
    info = yf.Ticker(symbol).info or {}
    out = {dst: info.get(src) for src, dst in INFO_FIELDS.items()}
    if out.get("summary"):
        out["summary"] = out["summary"][:1200]
    return out


def update_fundamentals(symbols: list[str], progress: Progress = _noop, workers: int = 8) -> int:
    results: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(_info, s): s for s in symbols}
        for n, fut in enumerate(as_completed(futures), 1):
            sym = futures[fut]
            try:
                results[sym] = fut.result()
            except Exception:  # one bad symbol must not stop the run
                pass
            if n % 10 == 0 or n == len(symbols):
                progress(n / len(symbols), f"Fundamentals {n}/{len(symbols)}")
    storage.save_fundamentals(results)
    return len(results)


def stock_news(symbol: str, limit: int = 10) -> list[dict]:
    """Yahoo Finance news items for one symbol."""
    try:
        items = yf.Ticker(symbol).news or []
    except Exception:
        return []
    out = []
    for it in items[:limit]:
        c = it.get("content", it)
        url = (c.get("canonicalUrl") or {}).get("url") or (c.get("clickThroughUrl") or {}).get("url")
        out.append({
            "title": c.get("title"),
            "summary": c.get("summary") or "",
            "published": c.get("pubDate"),
            "source": "Yahoo Finance · " + ((c.get("provider") or {}).get("displayName") or ""),
            "link": url,
        })
    return out


def intraday(symbol: str) -> pd.DataFrame:
    """Today's 5-minute bars (delayed ~15 min by Yahoo)."""
    try:
        return yf.Ticker(symbol).history(period="1d", interval="5m")
    except Exception:
        return pd.DataFrame()
