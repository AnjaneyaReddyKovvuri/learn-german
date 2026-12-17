"""Glue: refresh the database and build the in-memory market view."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pandas as pd

from . import analytics, fetch, storage
from .agent import MarketContext
from .universe import INDEX_SYMBOLS, load_universe


def all_symbols() -> list[str]:
    return list(load_universe().index) + list(INDEX_SYMBOLS.values())


def fundamentals_stale(max_age: timedelta = timedelta(days=1)) -> bool:
    age = storage.fundamentals_age()
    if age is None:
        return True
    if age.tzinfo is None:
        age = age.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) - age > max_age


def refresh(progress=fetch._noop, with_fundamentals: bool | None = None) -> dict:
    """Update prices (incremental) and, when stale or asked, fundamentals."""
    n_prices = fetch.update_prices(all_symbols(), lambda p, m: progress(p * 0.5, m))
    n_fund = 0
    if with_fundamentals or (with_fundamentals is None and fundamentals_stale()):
        n_fund = fetch.update_fundamentals(list(load_universe().index),
                                           lambda p, m: progress(0.5 + p * 0.5, m))
    progress(1.0, "Done")
    return {"price_rows": n_prices, "fundamentals": n_fund}


def build_context() -> MarketContext | None:
    close, volume = storage.price_matrices()
    if close.empty:
        return None
    universe = load_universe()
    shares = [c for c in close.columns if c in universe.index]
    metrics = analytics.compute_metrics(close[shares], volume[shares], universe,
                                        storage.load_fundamentals())
    as_of = pd.Timestamp(metrics["last_date"].max()).date()
    return MarketContext(metrics=metrics, close=close, as_of=as_of)
