#!/usr/bin/env python
"""Fetch the day's prices (and fundamentals once a day) into the database.

Run it by hand or from cron after Xetra closes (17:30 CET), e.g.:
    45 17 * * 1-5  cd /path/to/trade-tiger && .venv/bin/python update_data.py
"""
import argparse
import sys

from tradetiger import market, storage


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--fundamentals", action="store_true", help="refresh fundamentals even if fresh")
    p.add_argument("--no-fundamentals", action="store_true", help="prices only")
    a = p.parse_args()
    print(f"Database: {storage.ping()}")
    with_f = True if a.fundamentals else (False if a.no_fundamentals else None)
    res = market.refresh(lambda pct, msg: print(f"[{pct:4.0%}] {msg}", flush=True), with_f)
    ctx = market.build_context()
    print(f"Saved {res['price_rows']:,} price rows, {res['fundamentals']} fundamentals. "
          f"{len(ctx.metrics) if ctx else 0} shares, latest day {ctx.as_of if ctx else '-'}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
