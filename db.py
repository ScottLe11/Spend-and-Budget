import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.getenv("DATABASE_PATH", "budget.db"))

def get_db():
    conn = sqlite3.connect(DB_PATH, timeout = 10.0, check_same_thread = False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")

    try:
        yield conn
    finally:
        conn.close()
    

