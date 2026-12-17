"""Database layer: daily prices, fundamentals snapshots, watchlist.

Works on PostgreSQL (set DATABASE_URL) and on SQLite (the default), through SQLAlchemy.
"""
from __future__ import annotations

import json
from datetime import date, datetime, timezone
from functools import lru_cache
from pathlib import Path

import pandas as pd
from sqlalchemy import (Column, Date, DateTime, Float, MetaData, String, Table, Text,
                        create_engine, delete, func, select, text)
from sqlalchemy.engine import Engine

from .config import DATABASE_URL

metadata = MetaData()

prices = Table(
    "prices", metadata,
    Column("symbol", String(20), primary_key=True),
    Column("date", Date, primary_key=True),
    Column("open", Float), Column("high", Float), Column("low", Float),
    Column("close", Float), Column("volume", Float),
)

fundamentals = Table(
    "fundamentals", metadata,
    Column("symbol", String(20), primary_key=True),
    Column("fetched_at", DateTime(timezone=True)),
    Column("data", Text),  # JSON of selected yfinance .info fields
)

watchlist = Table(
    "watchlist", metadata,
    Column("symbol", String(20), primary_key=True),
    Column("added_at", DateTime(timezone=True)),
    Column("note", Text),
)


@lru_cache(maxsize=1)
def engine() -> Engine:
    url = DATABASE_URL
    if url.startswith("sqlite:///"):
        Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    eng = create_engine(url, pool_pre_ping=True, future=True)
    metadata.create_all(eng)
    return eng


def backend_name() -> str:
    return engine().dialect.name  # "postgresql" or "sqlite"


# ---------------------------------------------------------------- prices

def save_prices(df: pd.DataFrame) -> int:
    """Upsert long-format prices (symbol, date, open, high, low, close, volume)."""
    if df.empty:
        return 0
    df = df.dropna(subset=["close"]).copy()
    df["date"] = pd.to_datetime(df["date"]).dt.date
    eng = engine()
    with eng.begin() as conn:
        # Replace the overlapping window per symbol: portable across PostgreSQL and SQLite.
        for sym, start in df.groupby("symbol")["date"].min().items():
            conn.execute(delete(prices).where(prices.c.symbol == sym, prices.c.date >= start))
        conn.execute(prices.insert(), df[["symbol", "date", "open", "high", "low", "close", "volume"]]
                     .to_dict("records"))
    return len(df)


def last_price_dates() -> dict[str, date]:
    with engine().connect() as conn:
        rows = conn.execute(select(prices.c.symbol, func.max(prices.c.date)).group_by(prices.c.symbol))
        return {s: d for s, d in rows}


def load_prices(symbols: list[str] | None = None, since: date | None = None) -> pd.DataFrame:
    q = select(prices)
    if symbols:
        q = q.where(prices.c.symbol.in_(symbols))
    if since:
        q = q.where(prices.c.date >= since)
    with engine().connect() as conn:
        df = pd.read_sql(q, conn)
    df["date"] = pd.to_datetime(df["date"])
    return df


def price_matrices(since: date | None = None) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Two wide frames (index = date, columns = symbol): adjusted close and volume."""
    df = load_prices(since=since)
    if df.empty:
        return pd.DataFrame(), pd.DataFrame()
    close = df.pivot_table(index="date", columns="symbol", values="close").sort_index()
    volume = df.pivot_table(index="date", columns="symbol", values="volume").sort_index()
    return close, volume


# ---------------------------------------------------------------- fundamentals

def save_fundamentals(items: dict[str, dict]) -> None:
    now = datetime.now(timezone.utc)
    with engine().begin() as conn:
        for sym, data in items.items():
            conn.execute(delete(fundamentals).where(fundamentals.c.symbol == sym))
            conn.execute(fundamentals.insert().values(symbol=sym, fetched_at=now,
                                                      data=json.dumps(data, default=str)))


def load_fundamentals() -> pd.DataFrame:
    with engine().connect() as conn:
        rows = conn.execute(select(fundamentals)).all()
    if not rows:
        return pd.DataFrame()
    recs = []
    for sym, fetched_at, data in rows:
        d = json.loads(data)
        d["symbol"], d["fetched_at"] = sym, fetched_at
        recs.append(d)
    return pd.DataFrame(recs).set_index("symbol")


def fundamentals_age() -> datetime | None:
    with engine().connect() as conn:
        return conn.execute(select(func.min(fundamentals.c.fetched_at))).scalar()


# ---------------------------------------------------------------- watchlist

def get_watchlist() -> pd.DataFrame:
    with engine().connect() as conn:
        return pd.read_sql(select(watchlist).order_by(watchlist.c.added_at), conn)


def add_to_watchlist(symbol: str, note: str = "") -> None:
    with engine().begin() as conn:
        conn.execute(delete(watchlist).where(watchlist.c.symbol == symbol))
        conn.execute(watchlist.insert().values(symbol=symbol, note=note,
                                               added_at=datetime.now(timezone.utc)))


def remove_from_watchlist(symbol: str) -> None:
    with engine().begin() as conn:
        conn.execute(delete(watchlist).where(watchlist.c.symbol == symbol))


def ping() -> str:
    with engine().connect() as conn:
        conn.execute(text("select 1"))
    return backend_name()
