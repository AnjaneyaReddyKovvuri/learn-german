"""Trade Tiger: track German shares, find steady performers and rebound candidates, ask an agent.

Start with:  .venv/bin/streamlit run app.py
"""
from __future__ import annotations

import pandas as pd
import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots

from tradetiger import agent, analytics, fetch, market, news, sources, storage
from tradetiger.agent import PCT_COLS
from tradetiger.config import CLAUDE_MODEL
from tradetiger.universe import INDEX_SYMBOLS, INDEXES

st.set_page_config(page_title="Trade Tiger · German shares", page_icon="🐯", layout="wide")

# Colourblind-safe diverging scale: red (down) - grey (flat) - blue (up).
UP, DOWN, FLAT, LINE2, LINE3 = "#257de0", "#dc3c3d", "#efefef", "#f47230", "#666666"
DIVERGING = [[0, DOWN], [0.5, FLAT], [1, UP]]


# ------------------------------------------------------------------ data

def data_version() -> str:
    """Changes whenever the database gets new data, so cached views rebuild."""
    last = storage.last_price_dates()
    return f"{max(last.values()) if last else None}|{storage.fundamentals_age()}|{len(last)}"


@st.cache_resource(show_spinner="Computing metrics…")
def get_context(version: str):
    return market.build_context()


@st.cache_data(ttl=900, show_spinner=False)
def get_market_news():
    return news.market_news()


@st.cache_data(ttl=900, show_spinner=False)
def get_company_news(symbol: str, name: str):
    return news.company_news(name) + fetch.stock_news(symbol)


def run_refresh(with_fundamentals: bool | None):
    bar = st.sidebar.progress(0.0, "Starting…")
    market.refresh(lambda p, m: bar.progress(min(p, 1.0), m), with_fundamentals)
    bar.empty()
    st.cache_resource.clear()


def pct_view(df: pd.DataFrame) -> pd.DataFrame:
    """Fractions -> percent numbers for display."""
    out = df.copy()
    for c in out.columns:
        if c in PCT_COLS:
            out[c] = out[c] * 100
    return out


def colcfg(df: pd.DataFrame) -> dict:
    labels = {
        "name": "Name", "sector": "Sector", "indices": "Index", "last": "Price €", "chg_1d": "Today",
        "chg_1w": "1 week", "chg_1m": "1 month", "chg_3m": "3 months", "chg_6m": "6 months",
        "chg_ytd": "YTD", "chg_1y": "1 year", "cagr_3y": "3y p.a.", "cagr_5y": "5y p.a.",
        "vol_1y": "Volatility", "maxdd_1y": "Max drop 1y", "from_52w_high": "vs 52w high",
        "from_52w_low": "vs 52w low", "from_5y_high": "vs 5y high", "upside": "Analyst upside",
        "div_yield": "Div. yield", "profit_margin": "Margin", "roe": "ROE",
        "pos_months_24": "Up months (24m)", "pe": "P/E", "forward_pe": "Fwd P/E", "pb": "P/B",
        "rsi14": "RSI", "sharpe_1y": "Sharpe 1y", "rel_volume": "Rel. volume",
        "market_cap": "Market cap", "signal": "Signals", "rec_key": "Analysts say",
        "analysts": "# analysts", "rebound_reasons": "Why it might recover ✅ / risks ⚠️",
    }
    cfg = {}
    for c in df.columns:
        label = labels.get(c, c)
        if c in PCT_COLS:
            cfg[c] = st.column_config.NumberColumn(label, format="%+.1f%%")
        elif c in ("consistency_score", "rebound_score"):
            cfg[c] = st.column_config.ProgressColumn(
                "Consistency" if c.startswith("cons") else "Rebound score",
                min_value=0, max_value=100, format="%.0f")
        elif c == "market_cap":
            cfg[c] = st.column_config.NumberColumn(label, format="compact")
        elif c in ("last", "pe", "forward_pe", "pb", "rsi14", "sharpe_1y", "rel_volume"):
            cfg[c] = st.column_config.NumberColumn(label, format="%.2f")
        else:
            cfg[c] = st.column_config.Column(label)
    return cfg


def table(df: pd.DataFrame, cols: list[str], height: int | None = None, key: str | None = None):
    view = pct_view(df[[c for c in cols if c in df.columns]])
    kw = {"height": height} if height else {}
    st.dataframe(view, column_config=colcfg(view), width="stretch", **kw, key=key)


# ------------------------------------------------------------------ sidebar

st.sidebar.title("🐯 Trade Tiger")
st.sidebar.caption("German shares · DAX · MDAX · SDAX · TecDAX")

try:
    backend = storage.ping()
except Exception as e:
    st.error(f"Cannot connect to the database: {e}")
    st.stop()

if not storage.last_price_dates():
    st.info("First start: downloading 5 years of prices and the fundamentals (about a minute)…")
    run_refresh(True)

ctx = get_context(data_version())
if ctx is None:
    st.error("No price data could be downloaded. Check the internet connection and press Refresh.")
    st.stop()
M = ctx.metrics

c1, c2 = st.sidebar.columns(2)
if c1.button("🔄 Prices", help="Download the latest prices (incremental)", width="stretch"):
    run_refresh(False)
    st.rerun()
if c2.button("📑 + Fundamentals", help="Prices plus valuation & analyst data", width="stretch"):
    run_refresh(True)
    st.rerun()

fage = storage.fundamentals_age()
fund_line = f"**Fundamentals:** {fage:%d.%m.%Y %H:%M} UTC  \n" if fage else ""
st.sidebar.markdown(f"**Latest trading day:** {ctx.as_of:%d.%m.%Y}  \n{fund_line}"
                    f"**Database:** {backend}  ·  **Shares:** {len(M)}")

st.sidebar.divider()
f_index = st.sidebar.multiselect("Index", INDEXES, default=[], placeholder="All indices")
f_sector = st.sidebar.multiselect("Sector", sorted(M["sector"].unique()), placeholder="All sectors")
view = M
if f_index:
    view = view[view[f_index].any(axis=1)]
if f_sector:
    view = view[view["sector"].isin(f_sector)]
st.sidebar.caption(f"{len(view)} shares in view")
st.sidebar.divider()
st.sidebar.caption("Prices: Yahoo Finance (Xetra, ~15 min delayed). Scores are screens on past data, "
                   "**not investment advice**.")

# ------------------------------------------------------------------ tabs

tabs = st.tabs(["📈 Today", "🏆 Steady performers", "🔄 Rebound candidates", "🔍 Share detail",
                "🧮 Screener", "⭐ Watchlist", "📰 News & sources", "🐯 Ask the Tiger"])

# ---- Today
with tabs[0]:
    cols = st.columns(len(INDEX_SYMBOLS) + 1)
    for col, (name, sym) in zip(cols, INDEX_SYMBOLS.items()):
        c = ctx.close[sym].dropna() if sym in ctx.close else pd.Series(dtype=float)
        if len(c) > 1:
            col.metric(name, f"{c.iloc[-1]:,.0f}", f"{(c.iloc[-1] / c.iloc[-2] - 1):+.2%}")
    b = analytics.breadth(view)
    cols[-1].metric("Up / down today", f"{b['advancers']} / {b['decliners']}",
                    f"{b['above_sma200_pct']:.0%} above 200-day avg", delta_color="off")

    st.subheader(f"Market map · {ctx.as_of:%d.%m.%Y}")
    period = st.segmented_control("Change over", ["1d", "1w", "1m", "ytd", "1y"], default="1d",
                                  key="map_period") or "1d"
    pc = f"chg_{period}"
    tm = view.dropna(subset=[pc, "market_cap"]).reset_index()
    lim = {"1d": 0.03, "1w": 0.06, "1m": 0.10, "ytd": 0.3, "1y": 0.4}[period]
    sec = tm.groupby("sector")["market_cap"].sum()
    colors = tm[pc].clip(-lim, lim)
    fig = go.Figure(go.Treemap(
        ids=list(tm["symbol"]) + list(sec.index),
        labels=list(tm["name"]) + list(sec.index),
        parents=list(tm["sector"]) + [""] * len(sec),
        values=list(tm["market_cap"]) + list(sec.values),
        branchvalues="total",
        marker=dict(colors=list(colors) + [0] * len(sec), colorscale=DIVERGING, cmid=0,
                    cmin=-lim, cmax=lim, line=dict(width=2, color="white"),
                    colorbar=dict(title=f"{period}", tickformat="+.0%")),
        customdata=[[v, p_, s_] for v, p_, s_ in tm[[pc, "last", "symbol"]].values]
                   + [[None, None, ""]] * len(sec),
        texttemplate="<b>%{label}</b><br>%{customdata[0]:+.1%}",
        hovertemplate="<b>%{label}</b> %{customdata[2]}<br>%{customdata[1]:.2f} €<br>"
                      f"{period}: " + "%{customdata[0]:+.2%}<extra></extra>",
    ))
    fig.update_layout(height=560, margin=dict(t=10, l=0, r=0, b=0))
    st.plotly_chart(fig, width="stretch")

    g1, g2 = st.columns(2)
    basic = ["name", "indices", "last", "chg_1d", "chg_1w", "chg_1m", "rel_volume", "signal"]
    with g1:
        st.subheader("Top gainers today")
        table(view.nlargest(10, "chg_1d"), basic)
    with g2:
        st.subheader("Top losers today")
        table(view.nsmallest(10, "chg_1d"), basic)

    g3, g4 = st.columns(2)
    with g3:
        st.subheader("Unusual volume")
        st.caption("Today's volume vs its 20-day average: something is happening.")
        table(view[view["rel_volume"] >= 1.8].sort_values("rel_volume", ascending=False).head(10), basic)
    with g4:
        st.subheader("Sectors (median change)")
        sec = analytics.sector_summary(view)
        st.dataframe(pct_view(sec.rename(columns=lambda c: c)), width="stretch",
                     column_config=colcfg(sec))

# ---- Steady performers
with tabs[1]:
    st.subheader("Shares that perform well, consistently")
    st.markdown(
        "The **consistency score (0–100)** ranks every share against the others on: risk-adjusted "
        "return over 1 year (Sharpe, 25%), share of positive months over 24 months (20%), how straight "
        "the 1-year uptrend is (R², 20%), 3-year yearly growth (20%), how shallow the worst 1-year drop "
        "was (10%) and low volatility (5%). **Steady climber** = score ≥ 70, up over 1 year and 3 "
        "years, and trading above its 200-day average.")
    only = st.toggle("Only 'Steady climber' flagged shares", value=True)
    d = view[view["is_consistent"]] if only else view
    d = d.sort_values("consistency_score", ascending=False)
    table(d, ["name", "sector", "indices", "last", "consistency_score", "chg_1y", "cagr_3y", "cagr_5y",
              "pos_months_24", "maxdd_1y", "vol_1y", "sharpe_1y", "div_yield", "pe", "signal"],
          height=600)

    if not d.empty:
        top = d.head(8).index
        st.subheader("Growth of 100 € over 3 years (top 8)")
        c3 = ctx.close[top].iloc[-756:]
        c3 = c3 / c3.bfill().iloc[0] * 100
        palette = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"]
        fig = go.Figure()
        for i, s in enumerate(top):
            fig.add_scatter(x=c3.index, y=c3[s], name=M.at[s, "name"], mode="lines",
                            line=dict(width=2, color=palette[i]),
                            hovertemplate="%{y:.0f} €<extra>" + M.at[s, "name"] + "</extra>")
        fig.update_layout(height=430, hovermode="x unified", margin=dict(t=10, b=10),
                          yaxis_title="Value of 100 €", legend=dict(orientation="h", y=-0.15))
        st.plotly_chart(fig, width="stretch")

# ---- Rebound candidates
with tabs[2]:
    st.subheader("Collapsed shares with a chance of recovery")
    st.markdown(
        "Only shares **35% or more below their 5-year high**. The **rebound score** weighs: business "
        "quality 35% (profitable, return on equity, debt, earnings expected to grow, free-cash-flow "
        "yield), analysts 35% (upside to their average target and their rating; needs ≥ 3 analysts) "
        "and turning signals 30% (up over the last month, back above the 50-day average, RSI back "
        "from oversold, off the 52-week low, 20-day above 50-day average).")
    st.warning("A share that fell 60% can fall another 60%. Read the ⚠️ risks, check the news, and "
               "treat this as a list to research, not a list to buy.", icon="⚠️")
    d = view.dropna(subset=["rebound_score"]).sort_values("rebound_score", ascending=False)
    only_r = st.toggle("Only score ≥ 50", value=True)
    if only_r:
        d = d[d["is_rebound"]]
    table(d, ["name", "sector", "last", "rebound_score", "from_5y_high", "from_52w_low", "chg_1m",
              "upside", "rec_key", "analysts", "pe", "forward_pe", "rebound_reasons"], height=600)

    knives = view[view["signal"].str.contains("Falling knife")].sort_values("chg_1m")
    with st.expander(f"🔪 Falling knives ({len(knives)}): collapsed and still dropping"):
        table(knives, ["name", "sector", "last", "from_5y_high", "chg_1w", "chg_1m", "chg_3m", "rsi14",
                       "upside"])

# ---- Share detail
with tabs[3]:
    options = list(M.sort_values("name").index)
    default = st.session_state.get("detail_symbol", "SAP.DE")
    sym = st.selectbox("Share", options, index=options.index(default) if default in options else 0,
                       format_func=lambda s: f"{M.at[s, 'name']} ({s})")
    st.session_state["detail_symbol"] = sym
    r = M.loc[sym]
    st.header(f"{r['name']}  ·  {r['last']:.2f} €")
    st.caption(f"{sym} · {r['sector']} · {r['indices']} · {r.get('industry') or ''}  "
               f"{('· 🏷️ ' + r['signal']) if r['signal'] else ''}")

    k = st.columns(6)
    k[0].metric("Today", f"{r['chg_1d']:+.2%}")
    k[1].metric("1 month", f"{r['chg_1m']:+.1%}")
    k[2].metric("YTD", f"{r['chg_ytd']:+.1%}")
    k[3].metric("1 year", f"{r['chg_1y']:+.1%}")
    k[4].metric("3y p.a.", f"{r['cagr_3y']:+.1%}" if pd.notna(r["cagr_3y"]) else "–")
    k[5].metric("vs 5y high", f"{r['from_5y_high']:+.0%}")

    per = st.segmented_control("Period", ["1m", "3m", "6m", "1y", "3y", "5y"], default="1y",
                               key="detail_period") or "1y"
    n = {"1m": 21, "3m": 63, "6m": 126, "1y": 252, "3y": 756, "5y": 1300}[per]
    px = storage.load_prices([sym]).set_index("date").sort_index()
    full = px["close"]
    sma50, sma200 = full.rolling(50).mean(), full.rolling(200).mean()
    px, sma50, sma200 = px.iloc[-n:], sma50.iloc[-n:], sma200.iloc[-n:]
    fig = make_subplots(rows=2, cols=1, shared_xaxes=True, row_heights=[0.78, 0.22], vertical_spacing=0.03)
    fig.add_scatter(x=px.index, y=px["close"], name="Price", line=dict(color=UP, width=2), row=1, col=1,
                    hovertemplate="%{y:.2f} €<extra>Price</extra>")
    fig.add_scatter(x=sma50.index, y=sma50, name="50-day avg", line=dict(color=LINE2, width=2),
                    row=1, col=1, hovertemplate="%{y:.2f} €<extra>50d</extra>")
    fig.add_scatter(x=sma200.index, y=sma200, name="200-day avg", line=dict(color=LINE3, width=2, dash="dot"),
                    row=1, col=1, hovertemplate="%{y:.2f} €<extra>200d</extra>")
    if pd.notna(r.get("target_mean")):
        fig.add_hline(y=r["target_mean"], line=dict(color=LINE3, width=1, dash="dash"), row=1, col=1,
                      annotation_text=f"Analyst target {r['target_mean']:.2f} €",
                      annotation_position="top left")
    fig.add_bar(x=px.index, y=px["volume"], name="Volume", marker_color="#9dc8f7", row=2, col=1,
                showlegend=False, hovertemplate="%{y:,.0f}<extra>Volume</extra>")
    fig.update_layout(height=520, hovermode="x unified", margin=dict(t=10, b=10),
                      legend=dict(orientation="h", y=1.04))
    fig.update_yaxes(title_text="€", row=1, col=1)
    st.plotly_chart(fig, width="stretch")

    a, b2, c = st.columns(3)
    with a:
        st.markdown("**Valuation**")
        st.markdown(
            f"- Market cap: {r['market_cap'] / 1e9:,.1f} bn €\n"
            f"- P/E: {r['pe']:.1f} · forward P/E: {r['forward_pe']:.1f}\n"
            f"- P/B: {r['pb']:.2f}\n"
            f"- Dividend yield: {r['div_yield']:.2%}\n"
            f"- FCF yield: {r['fcf_yield']:.2%}".replace("nan", "–"))
    with b2:
        st.markdown("**Business**")
        st.markdown(
            f"- Profit margin: {r['profit_margin']:.1%}\n"
            f"- Return on equity: {r['roe']:.1%}\n"
            f"- Revenue growth: {r['revenue_growth']:.1%}\n"
            f"- Debt/equity: {r['debt_to_equity']:.0f}%".replace("nan", "–"))
    with c:
        st.markdown("**Analysts & technicals**")
        st.markdown(
            f"- Target: {r['target_mean']:.2f} € ({r['upside']:+.0%}), {r.get('rec_key') or '–'}, "
            f"{r['analysts']:.0f} analysts\n"
            f"- RSI(14): {r['rsi14']:.0f} · Sharpe 1y: {r['sharpe_1y']:.2f}\n"
            f"- Volatility: {r['vol_1y']:.0%} · max drop 1y: {r['maxdd_1y']:.0%}\n"
            f"- Consistency: {r['consistency_score']:.0f}/100 · Rebound: "
            f"{r['rebound_score']:.0f}".replace("nan", "–"))
    if isinstance(r.get("rebound_reasons"), str):
        st.info(r["rebound_reasons"])
    if isinstance(r.get("summary"), str):
        with st.expander("About the company"):
            st.write(r["summary"])

    wl = set(storage.get_watchlist()["symbol"])
    if sym in wl:
        if st.button("★ Remove from watchlist"):
            storage.remove_from_watchlist(sym)
            st.rerun()
    elif st.button("☆ Add to watchlist"):
        storage.add_to_watchlist(sym)
        st.rerun()

    st.markdown("**More on this share:** " + " · ".join(
        f"[{k}]({v})" for k, v in sources.links(sym, r["name"], r.get("website")).items()))

    t1, t2, t3 = st.tabs(["📰 News", "📊 TradingView chart", "🧭 TradingView technical rating"])
    with t1:
        for it in get_company_news(sym, r["name"])[:15]:
            when = it["published"]
            when = when.strftime("%d.%m. %H:%M") if hasattr(when, "strftime") else (when or "")[:10]
            st.markdown(f"- [{it['title']}]({it['link']})  \n  <small>{it['source']} · {when}</small>",
                        unsafe_allow_html=True)
    with t2:
        st.iframe(sources.tv_chart(sym), height=540)
    with t3:
        st.iframe(sources.tv_technicals(sym), height=440)

# ---- Screener
with tabs[4]:
    st.subheader("Screener")
    s1, s2, s3, s4 = st.columns(4)
    max_pe = s1.number_input("Max P/E", 0.0, 500.0, 0.0, help="0 = no limit")
    min_div = s2.number_input("Min dividend yield %", 0.0, 20.0, 0.0)
    min_up = s3.number_input("Min analyst upside %", -100.0, 300.0, -100.0)
    sig = s4.multiselect("Signal", ["Steady climber", "Rebound candidate", "Falling knife", "52w high",
                                    "Overbought", "Oversold", "Unusual volume"])
    d = view.copy()
    if max_pe:
        d = d[(d["pe"] > 0) & (d["pe"] <= max_pe)]
    if min_div:
        d = d[d["div_yield"] * 100 >= min_div]
    if min_up > -100:
        d = d[d["upside"] * 100 >= min_up]
    for s in sig:
        d = d[d["signal"].str.contains(s)]
    st.caption(f"{len(d)} shares")
    cols = ["name", "sector", "indices", "last", "chg_1d", "chg_1w", "chg_1m", "chg_ytd", "chg_1y",
            "cagr_3y", "from_5y_high", "pe", "forward_pe", "div_yield", "upside", "rec_key",
            "consistency_score", "rebound_score", "rsi14", "market_cap", "signal"]
    table(d, cols, height=620)
    st.download_button("⬇️ CSV", d[cols].to_csv().encode(), "trade_tiger_screen.csv", "text/csv")

# ---- Watchlist
with tabs[5]:
    wl = storage.get_watchlist()
    syms = [s for s in wl["symbol"] if s in M.index]
    if not syms:
        st.info("Your watchlist is empty. Add shares from the **Share detail** tab.")
    else:
        table(M.loc[syms], ["name", "last", "chg_1d", "chg_1w", "chg_1m", "chg_ytd", "chg_1y",
                            "from_5y_high", "upside", "consistency_score", "rebound_score", "signal"])
        c = ctx.close[syms].iloc[-252:]
        c = c / c.bfill().iloc[0] * 100
        fig = go.Figure()
        for s in syms:
            fig.add_scatter(x=c.index, y=c[s], name=M.at[s, "name"], mode="lines", line=dict(width=2))
        fig.update_layout(height=400, yaxis_title="1 year, start = 100", hovermode="x unified",
                          margin=dict(t=10, b=10), legend=dict(orientation="h", y=-0.15))
        st.plotly_chart(fig, width="stretch")

# ---- News & sources
with tabs[6]:
    n1, n2 = st.columns([3, 2])
    with n1:
        st.subheader("German market news")
        srcs = st.multiselect("Sources", list(news.FEEDS), placeholder="All sources")
        items = [i for i in get_market_news() if not srcs or i["source"] in srcs]
        for it in items[:60]:
            when = it["published"].astimezone().strftime("%d.%m. %H:%M") if it["published"] else ""
            st.markdown(f"**[{it['title']}]({it['link']})**  \n<small>{it['source']} · {when}</small>",
                        unsafe_allow_html=True)
    with n2:
        st.subheader("Economic calendar (DE / EU)")
        st.iframe(sources.tv_events(), height=540)
        st.subheader("Official & data sources")
        for k, v in sources.INDEX_LINKS.items():
            st.markdown(f"- [{k}]({v})")
    st.subheader("TradingView heatmap")
    hm = st.segmented_control("Index", INDEXES, default="DAX", key="tv_hm") or "DAX"
    st.iframe(sources.tv_heatmap(hm), height=540)

# ---- Ask the Tiger
with tabs[7]:
    st.subheader("🐯 Ask the Tiger")
    st.caption(f"An agent ({CLAUDE_MODEL}) that answers with this app's data, German news and web search. "
               "Try: *Which shares are doing well today?* · *Welche DAX-Aktien steigen seit Jahren stetig?* · "
               "*Which collapsed shares could come back, and why?* · *Compare Siemens Energy and RWE*")
    if "chat_api" not in st.session_state:
        st.session_state.chat_api, st.session_state.chat_view = [], []
    if st.button("New conversation"):
        st.session_state.chat_api, st.session_state.chat_view = [], []

    for role, text, events in st.session_state.chat_view:
        with st.chat_message(role, avatar="🐯" if role == "assistant" else None):
            if events:
                with st.expander(f"{len(events)} steps"):
                    st.markdown("\n".join(f"- `{e}`" for e in events))
            st.markdown(text)

    if prompt := st.chat_input("Ask about German shares…"):
        st.session_state.chat_view.append(("user", prompt, []))
        with st.chat_message("user"):
            st.markdown(prompt)
        with st.chat_message("assistant", avatar="🐯"):
            events: list[str] = []
            status = st.status("Thinking…", expanded=False)
            msgs = st.session_state.chat_api
            checkpoint = len(msgs)
            msgs.append({"role": "user", "content": prompt})

            def on_event(e: str):
                events.append(e)
                status.update(label=e[:120])
                status.write(e)

            try:
                answer = agent.ask(ctx, msgs, on_event)
                status.update(label=f"Done · {len(events)} steps", state="complete")
            except Exception as e:  # keep the conversation usable after an API error
                del msgs[checkpoint:]
                status.update(label="Error", state="error")
                answer = agent.explain_error(e)
            st.markdown(answer)
        st.session_state.chat_view.append(("assistant", answer, events))
