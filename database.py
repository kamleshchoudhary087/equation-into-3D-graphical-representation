import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "mathvision.db"


def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS calculations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            module TEXT NOT NULL,
            method TEXT NOT NULL,
            inputs TEXT NOT NULL,
            result TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )""")


def save_calculation(module, method, inputs, result):
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("INSERT INTO calculations(module,method,inputs,result) VALUES(?,?,?,?)",
                     (module, method, inputs, result))


def get_history(limit=100):
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        return [dict(row) for row in conn.execute(
            "SELECT * FROM calculations ORDER BY id DESC LIMIT ?", (limit,)).fetchall()]