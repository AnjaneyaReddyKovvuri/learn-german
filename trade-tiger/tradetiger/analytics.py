"""Per-share metrics and the two screens: steady performers and rebound candidates.

Everything here is a heuristic on past prices and published fundamentals. It sorts
the list so you know where to look; it is not a forecast and not investment advice.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

TRADING_DAYS = 252
PERIODS = {"1d": 1, "1w": 5, "1m": 21, "3m": 63, "6m": 126, "1y": 252}


def _ret(c: pd.Series, n: int) -> float:
    return c.iloc[-1] / c.iloc[-1 - n] - 1 if len(c) > n else np.nan


def _rsi(c: pd.Series, n: int = 14) -> pd.Series:
    d = c.diff()
    up = d.clip(lower=0).ewm(alpha=1 / n, adjust=False).mean()
    down = (-d.clip(upper=0)).ewm(alpha=1 / n, adjust=False).mean()
    return 100 - 100 / (1 + up / down.replace(0, np.nan))


def _trend(c: pd.Series) -> tuple[float, float]:
    """R² and annualised slope of log price on time: how straight and how steep the climb is."""
    y = np.log(c.values)
    x = np.arange(len(y))
    slope, intercept = np.polyfit(x, y, 1)
    fit = slope * x + intercept
    ss_res = ((y - fit) ** 2).sum()
    ss_tot = ((y - y.mean()) ** 2).sum()
    r2 = 1 - ss_res / ss_tot if ss_tot else 0.0
    return r2, np.expm1(slope * TRADING_DAYS)


def _one(c: pd.Series, v: pd.Series | None) -> dict:
    c = c.dropna()
    last = c.iloc[-1]
    r = c.pct_change().dropna()
    y1 = c.iloc[-TRADING_DAYS:]
    m: dict = {"last": last, "last_date": c.index[-1]}
    for k, n in PERIODS.items():
        m[f"chg_{k}"] = _ret(c, n)
    prev_year = c[c.index.year < c.index[-1].year]
    m["chg_ytd"] = last / prev_year.iloc[-1] - 1 if len(prev_year) else np.nan
    m["cagr_3y"] = (last / c.iloc[-3 * TRADING_DAYS]) ** (1 / 3) - 1 if len(c) > 3 * TRADING_DAYS else np.nan
    m["cagr_5y"] = (last / c.iloc[0]) ** (TRADING_DAYS / len(c)) - 1 if len(c) > 4.5 * TRADING_DAYS else np.nan

    r1 = r.iloc[-TRADING_DAYS:]
    m["vol_1y"] = r1.std() * np.sqrt(TRADING_DAYS)
    m["sharpe_1y"] = (r1.mean() * TRADING_DAYS) / m["vol_1y"] if m["vol_1y"] else np.nan
    m["maxdd_1y"] = (y1 / y1.cummax() - 1).min()
    m["high_52w"], m["low_52w"] = y1.max(), y1.min()
    m["from_52w_high"] = last / m["high_52w"] - 1
    m["from_52w_low"] = last / m["low_52w"] - 1
    m["high_5y"] = c.max()
    m["from_5y_high"] = last / m["high_5y"] - 1
    m["new_52w_high"] = last >= m["high_52w"] * 0.999

    for n in (20, 50, 200):
        m[f"sma{n}"] = c.iloc[-n:].mean() if len(c) >= n else np.nan
    m["above_sma50"] = last > m["sma50"]
    m["above_sma200"] = last > m["sma200"]
    m["golden_cross"] = m["sma50"] > m["sma200"]
    rsi = _rsi(c)
    m["rsi14"] = rsi.iloc[-1]
    m["rsi_min_2m"] = rsi.iloc[-42:].min()

    monthly = c.resample("ME").last().pct_change().dropna()
    m["pos_months_24"] = (monthly.iloc[-24:] > 0).mean() if len(monthly) >= 12 else np.nan
    if len(y1) >= 120:
        m["trend_r2_1y"], m["trend_slope_1y"] = _trend(y1)
    else:
        m["trend_r2_1y"] = m["trend_slope_1y"] = np.nan

    if v is not None:
        v = v.reindex(c.index).fillna(0)
        avg = v.iloc[-21:-1].mean()
        m["rel_volume"] = v.iloc[-1] / avg if avg else np.nan
        m["turnover_eur_20d"] = (v.iloc[-20:] * c.iloc[-20:]).mean()
    return m


def _pct(s: pd.Series, higher_is_better: bool = True) -> pd.Series:
    """Percentile rank 0..1; missing values get the neutral 0.5."""
    return s.rank(pct=True, ascending=higher_is_better).fillna(0.5)


def compute_metrics(close: pd.DataFrame, volume: pd.DataFrame | None,
                    universe: pd.DataFrame, fundamentals: pd.DataFrame) -> pd.DataFrame:
    rows = {}
    for sym in close.columns:
        c = close[sym].dropna()
        if len(c) < 30:
            continue
        rows[sym] = _one(c, volume[sym] if volume is not None and sym in volume else None)
    df = pd.DataFrame.from_dict(rows, orient="index")
    if df.empty:
        return df
    df = universe.join(df, how="inner")
    if not fundamentals.empty:
        df = df.join(fundamentals.drop(columns=["fetched_at"], errors="ignore"), how="left")
    for col in ("market_cap", "pe", "forward_pe", "pb", "target_mean", "rec_mean", "analysts",
                "profit_margin", "roe", "debt_to_equity", "revenue_growth", "earnings_growth",
                "dividend_rate", "payout_ratio", "free_cashflow"):
        if col not in df:
            df[col] = np.nan
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["upside"] = df["target_mean"] / df["last"] - 1
    df["div_yield"] = df["dividend_rate"] / df["last"]
    df["fcf_yield"] = df["free_cashflow"] / df["market_cap"]

    _score_consistency(df)
    _score_rebound(df)
    df["signal"] = df.apply(_signal, axis=1)
    return df.sort_values("market_cap", ascending=False)


def _score_consistency(df: pd.DataFrame) -> None:
    """Steady performers: up most months, smooth rising trend, good risk-adjusted return, shallow dips."""
    straight = df["trend_r2_1y"] * np.sign(df["trend_slope_1y"])
    parts = {
        "sharpe_1y": (_pct(df["sharpe_1y"]), 0.25),
        "pos_months": (_pct(df["pos_months_24"]), 0.20),
        "straight_trend": (_pct(straight), 0.20),
        "cagr_3y": (_pct(df["cagr_3y"]), 0.20),
        "shallow_dd": (_pct(df["maxdd_1y"]), 0.10),
        "low_vol": (_pct(df["vol_1y"], higher_is_better=False), 0.05),
    }
    df["consistency_score"] = 100 * sum(p * w for p, w in parts.values())
    df["is_consistent"] = ((df["consistency_score"] >= 70) & (df["chg_1y"] > 0)
                           & (df["cagr_3y"].fillna(0) > 0) & df["above_sma200"])


def _score_rebound(df: pd.DataFrame, collapse: float = -0.35) -> None:
    """Collapsed shares (far below their 5-year high) that still look healthy and are turning up."""
    collapsed = df["from_5y_high"] <= collapse
    quality = (
        (df["profit_margin"] > 0).astype(float) * 0.35
        + _pct(df["roe"]) * 0.2
        + _pct(df["debt_to_equity"], higher_is_better=False) * 0.15
        + ((df["forward_pe"] > 0) & (df["forward_pe"] < df["pe"])).astype(float) * 0.15        # earnings expected to grow
        + _pct(df["fcf_yield"]) * 0.15
    )
    analysts = (_pct(df["upside"]) * 0.6
                + _pct(df["rec_mean"], higher_is_better=False) * 0.4) * (df["analysts"].fillna(0) >= 3)
    turning = (
        (df["chg_1m"] > 0).astype(float) * 0.25
        + df["above_sma50"].astype(float) * 0.25
        + ((df["rsi_min_2m"] < 35) & (df["rsi14"] > 40)).astype(float) * 0.2  # bounced out of oversold
        + (df["from_52w_low"] > 0.10).astype(float) * 0.15
        + (df["sma20"] > df["sma50"]).astype(float) * 0.15
    )
    score = 100 * (0.35 * quality + 0.35 * analysts + 0.30 * turning)
    df["rebound_score"] = score.where(collapsed)
    df["is_rebound"] = collapsed & (df["rebound_score"] >= 50)
    df["rebound_reasons"] = df.apply(_rebound_reasons, axis=1).where(collapsed)


def _fmt(x: float) -> str:
    return f"{x:+.0%}"


def _rebound_reasons(r: pd.Series) -> str:
    good, bad = [], []
    good.append(f"{_fmt(r['from_5y_high'])} below 5y high")
    if r.get("analysts", 0) and r["analysts"] >= 3 and pd.notna(r["upside"]):
        (good if r["upside"] > 0.15 else bad).append(
            f"analyst target {_fmt(r['upside'])} ({int(r['analysts'])} analysts, {r.get('rec_key') or '?'})")
    if pd.notna(r["profit_margin"]):
        (good if r["profit_margin"] > 0 else bad).append(
            f"{'profitable' if r['profit_margin'] > 0 else 'loss-making'} (margin {r['profit_margin']:.1%})")
    if pd.notna(r["forward_pe"]) and pd.notna(r["pe"]) and 0 < r["forward_pe"] < r["pe"]:
        good.append(f"earnings expected up (P/E {r['pe']:.0f} → fwd {r['forward_pe']:.0f})")
    if pd.notna(r["debt_to_equity"]) and r["debt_to_equity"] > 200:
        bad.append(f"high debt (D/E {r['debt_to_equity']:.0f}%)")
    if r["above_sma50"]:
        good.append("back above 50-day average")
    elif r["chg_1m"] < -0.08:
        bad.append(f"still falling ({_fmt(r['chg_1m'])} in 1m)")
    if r["rsi_min_2m"] < 35 and r["rsi14"] > 40:
        good.append("RSI recovered from oversold")
    if r["from_52w_low"] > 0.10:
        good.append(f"{_fmt(r['from_52w_low'])} off 52w low")
    return "✅ " + "; ".join(good) + ("  ⚠️ " + "; ".join(bad) if bad else "")


def _signal(r: pd.Series) -> str:
    tags = []
    if r.get("is_consistent"):
        tags.append("Steady climber")
    if r.get("is_rebound"):
        tags.append("Rebound candidate")
    if r["from_5y_high"] <= -0.35 and r["chg_1m"] < -0.10 and not r["above_sma50"]:
        tags.append("Falling knife")
    if r["new_52w_high"]:
        tags.append("52w high")
    if r["rsi14"] >= 75:
        tags.append("Overbought")
    elif r["rsi14"] <= 30:
        tags.append("Oversold")
    if r.get("rel_volume", 0) and r["rel_volume"] >= 2.5:
        tags.append("Unusual volume")
    return ", ".join(tags)


def sector_summary(df: pd.DataFrame) -> pd.DataFrame:
    g = df.groupby("sector")
    out = g[["chg_1d", "chg_1w", "chg_1m", "chg_ytd", "chg_1y"]].median()
    out["shares"] = g.size()
    out["market_cap"] = g["market_cap"].sum()
    return out.sort_values("chg_1d", ascending=False)


def breadth(df: pd.DataFrame) -> dict:
    up, down = int((df["chg_1d"] > 0).sum()), int((df["chg_1d"] < 0).sum())
    return {"advancers": up, "decliners": down, "unchanged": len(df) - up - down,
            "above_sma200_pct": float(df["above_sma200"].mean()),
            "new_52w_highs": int(df["new_52w_high"].sum())}
