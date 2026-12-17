# 🐯 Trade Tiger: German shares tracker

A desktop-in-the-browser app (Streamlit) for the ~157 shares in **DAX, MDAX, SDAX and TecDAX**:

| Tab | What it does |
|---|---|
| 📈 **Today** | Index levels, advancers/decliners, a market map (treemap by sector and market cap, coloured by 1d / 1w / 1m / YTD / 1y change), top gainers and losers, unusual volume, sector table |
| 🏆 **Steady performers** | Shares that perform well consistently, ranked by a 0–100 consistency score, and a "growth of 100 €" chart |
| 🔄 **Rebound candidates** | Shares ≥ 35% below their 5-year high that still look healthy and are turning up, each with ✅ reasons and ⚠️ risks. A "falling knives" list shows collapsed shares that are still dropping |
| 🔍 **Share detail** | Price chart with 50/200-day averages, volume and analyst target; valuation, business and analyst numbers; company news; links to Börse Frankfurt, finanzen.net, onvista, ariva, boerse.de, Yahoo, Google Finance, TradingView, MarketScreener; embedded TradingView chart and technical rating |
| 🧮 **Screener** | Every share with all metrics; filter by P/E, dividend yield, analyst upside and signals; CSV export |
| ⭐ **Watchlist** | Your shares, stored in the database |
| 📰 **News & sources** | Headlines from tagesschau, Handelsblatt, WirtschaftsWoche, onvista, Der Aktionär, Spiegel, NZZ and Google News; DE/EU economic calendar; TradingView heatmap for each index |
| 🐯 **Ask the Tiger** | A Claude agent you can ask in English or German: *"Which shares are doing well today?"*, *"Welche DAX-Aktien steigen seit Jahren stetig?"*, *"Which collapsed shares could recover?"*, *"Compare RWE and E.ON"*. It answers from the app's data through 11 tools and uses web search for the reasons behind moves |

> Scores are screens on past prices and published fundamentals. They are not forecasts and not investment advice.

## Start

```bash
cd trade-tiger
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/streamlit run app.py
```

On first start it downloads 5 years of daily prices and the fundamentals (about 30 seconds) into
`data/tradetiger.db` (SQLite). Then open http://localhost:8501.

### Agent access (Claude API)

The agent tab needs Claude API access, from a Claude Console account (separate from claude.ai):

```bash
ant auth login        # browser sign-in, no key to copy, or:
echo 'ANTHROPIC_API_KEY=sk-ant-...' >> .env
```

Model and effort can be changed in `.env` (`TT_MODEL`, `TT_EFFORT`). Each question costs API tokens.
The rest of the app works without it.

### PostgreSQL (recommended for long-term daily history)

```bash
docker compose up -d                  # or install PostgreSQL yourself
cp .env.example .env                  # and uncomment DATABASE_URL
.venv/bin/python update_data.py       # tables are created automatically
```

Without `DATABASE_URL` the app uses SQLite, with the same tables.

### Daily update

The app refreshes on the 🔄 buttons. To collect data every trading day without opening the app, add a cron job:

```
45 17 * * 1-5  cd /path/to/trade-tiger && .venv/bin/python update_data.py
```

Prices update incrementally; fundamentals refresh when they are more than a day old.

## How the scores work

**Consistency score (0–100):** each share is ranked against all the others on its 1-year Sharpe
ratio (25%), share of positive months over 24 months (20%), how straight its 1-year uptrend is
(R² of log price, 20%), 3-year yearly growth (20%), how shallow its worst 1-year drop was (10%)
and low volatility (5%). It is tagged **Steady climber** when the score is ≥ 70, it is up over 1
and 3 years, and it trades above its 200-day average.

**Rebound score (0–100)**, only for shares ≥ 35% below their 5-year high:
- 35% quality: profitable, return on equity, low debt, earnings expected to grow (forward P/E below trailing P/E), free-cash-flow yield
- 35% analysts: upside to the average price target and the average rating (needs ≥ 3 analysts)
- 30% turning signals: up over the last month, back above the 50-day average, RSI back from oversold, ≥ 10% off the 52-week low, 20-day above 50-day average

Other signals: *Falling knife* (collapsed and still falling), *52w high*, *Overbought* / *Oversold* (RSI), *Unusual volume* (≥ 2.5× the 20-day average).

## Data sources

| Source | Used for |
|---|---|
| Yahoo Finance via `yfinance` | Daily Xetra prices (adjusted), volume, fundamentals, analyst targets, company news |
| Wikipedia | Index membership (`universe.refresh_dax()` checks the current DAX 40) |
| RSS: tagesschau, Handelsblatt, WiWo, onvista, Der Aktionär, Spiegel, NZZ | Market news |
| Google News (German) | News per company |
| TradingView widgets | Embedded charts, technical rating, index heatmaps, economic calendar |
| Links | Börse Frankfurt, finanzen.net, onvista, ariva, boerse.de, Google Finance, MarketScreener, Unternehmensregister, BaFin directors' dealings, Bundesbank, ECB |

finanzen.net, FAZ, ariva and boersennews block RSS readers or have dropped their feeds, so the app links to them instead.
Index membership changes every quarter. Update `tradetiger/universe.py` when it does.

## Layout

```
app.py                 Streamlit GUI
update_data.py         CLI / cron updater
tradetiger/
  universe.py          DAX / MDAX / SDAX / TecDAX members (Yahoo symbols)
  fetch.py             yfinance downloads
  storage.py           SQLAlchemy: PostgreSQL or SQLite (prices, fundamentals, watchlist)
  analytics.py         metrics, consistency and rebound scores, signals
  news.py              RSS feeds and Google News
  sources.py           external links and TradingView embeds
  agent.py             Claude agent: tools, system prompt, tool loop
  market.py            refresh + build the in-memory view
```
