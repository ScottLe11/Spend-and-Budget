import sys
from pathlib import Path
from ingest import ingest_csv_stream  
import sqlite3

DB_PATH = Path("budget.db")

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def main():
    if len(sys.argv) < 2:
        print("incorrect usage. Structure -> uv run python main.py <path_to_csv> ") 
        raise SystemExit(1)

    path = Path(sys.argv[2])
    conn = get_connection()
    try:

        with (open(path, "r", encoding="utf-8")) as f:
            ingest_csv_stream(f, conn)
    finally:
        conn.close()

    

if __name__ == "__main__":
    main()  