"""Settings, read from the environment or a .env file next to app.py."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

# PostgreSQL, e.g. postgresql+psycopg://tiger:tiger@localhost:5432/tradetiger
# Without it the app keeps its data in a local SQLite file, so it runs with no setup.
DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{ROOT / 'data' / 'tradetiger.db'}"

# Model for the "Ask the Tiger" agent.
CLAUDE_MODEL = os.getenv("TT_MODEL", "claude-opus-5-5")
CLAUDE_EFFORT = os.getenv("TT_EFFORT", "medium")

# How many years of daily prices to keep.
HISTORY_YEARS = int(os.getenv("TT_HISTORY_YEARS", "5"))
