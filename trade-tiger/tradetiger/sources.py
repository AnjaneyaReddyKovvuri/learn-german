"""Links to German and international share-information sites, and embeddable TradingView widgets."""
from __future__ import annotations

import json
import urllib.parse


def base(symbol: str) -> str:
    return symbol.split(".")[0]


def links(symbol: str, name: str, website: str | None = None) -> dict[str, str]:
    q = urllib.parse.quote(name)
    b = base(symbol)
    out = {
        "Börse Frankfurt": f"https://www.boerse-frankfurt.de/suchergebnisse?searchTerms={q}",
        "finanzen.net": f"https://www.finanzen.net/suchergebnis.asp?_search={q}",
        "onvista": f"https://www.onvista.de/suche/?searchValue={q}",
        "ariva": f"https://www.ariva.de/search/search.m?searchname={q}",
        "boerse.de": f"https://www.boerse.de/suche/?search={q}",
        "Yahoo Finance": f"https://finance.yahoo.com/quote/{symbol}",
        "Google Finance": f"https://www.google.com/finance/quote/{b}:ETR",
        "TradingView": f"https://www.tradingview.com/symbols/XETR-{b}/",
        "MarketScreener": f"https://www.marketscreener.com/search/?q={q}",
        "Unternehmensregister": f"https://www.unternehmensregister.de/ureg/search1.1.html?searchTerm={q}",
    }
    if website:
        out["Company website"] = website
    return out


INDEX_LINKS = {
    "Deutsche Börse indices (DAX family)": "https://www.stoxx.com/index-details?symbol=DAX",
    "Börse Frankfurt – DAX": "https://www.boerse-frankfurt.de/index/dax",
    "tagesschau Börse": "https://www.tagesschau.de/wirtschaft/boersenkurse/",
    "Bundesbank statistics": "https://www.bundesbank.de/en/statistics",
    "BaFin directors' dealings": "https://portal.mvp.bafin.de/database/DealingsInfo/",
    "ECB rates": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html",
}


def _widget(script: str, config: dict, height: int) -> str:
    return f"""
<div class="tradingview-widget-container" style="height:{height}px;width:100%">
  <div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>
  <script type="text/javascript" src="https://s3.tradingview.com/external-embedding/{script}" async>
  {json.dumps(config)}
  </script>
</div>"""


def tv_chart(symbol: str, height: int = 520, theme: str = "light") -> str:
    return _widget("embed-widget-advanced-chart.js", {
        "symbol": f"XETR:{base(symbol)}", "interval": "D", "timezone": "Europe/Berlin",
        "theme": theme, "style": "1", "locale": "de_DE", "autosize": True,
        "allow_symbol_change": True, "studies": ["STD;RSI", "STD;MACD"],
    }, height)


def tv_technicals(symbol: str, height: int = 420, theme: str = "light") -> str:
    return _widget("embed-widget-technical-analysis.js", {
        "symbol": f"XETR:{base(symbol)}", "interval": "1D", "showIntervalTabs": True,
        "locale": "de_DE", "colorTheme": theme, "isTransparent": False,
        "width": "100%", "height": height,
    }, height)


def tv_heatmap(index: str = "DAX", height: int = 520, theme: str = "light") -> str:
    source = {"DAX": "DAX", "MDAX": "MDAX", "SDAX": "SDAX", "TecDAX": "TECDAX"}.get(index, "DAX")
    return _widget("embed-widget-stock-heatmap.js", {
        "exchanges": [], "dataSource": source, "grouping": "sector", "blockSize": "market_cap_basic",
        "blockColor": "change", "locale": "de_DE", "colorTheme": theme, "hasTopBar": True,
        "isZoomEnabled": True, "hasSymbolTooltip": True, "width": "100%", "height": height,
    }, height)


def tv_events(height: int = 520, theme: str = "light") -> str:
    """Economic calendar for Germany and the euro area."""
    return _widget("embed-widget-events.js", {
        "colorTheme": theme, "isTransparent": False, "width": "100%", "height": height,
        "locale": "de_DE", "importanceFilter": "0,1", "countryFilter": "de,eu",
    }, height)
