import sqlite3
from pathlib import Path
from fastapi import FastAPI

DB_PATH = Path("budget.db")
app = FastAPI(title="Spend and Budget API")