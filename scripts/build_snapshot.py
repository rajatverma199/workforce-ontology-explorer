"""Build the read-only workforce dataset from the same fixtures as Unity Catalog."""

import sqlite3
import sys
import tempfile
from pathlib import Path

from build_sql import business, meta, metadata_rows, objects

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "prototype"))
from semantics import METRICS
from store import PREFIX


def build(out):
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        staged = Path(tmp) / out.name
        db = sqlite3.connect(staged)
        try:
            for _, table, _, _, fields in objects:
                columns = ", ".join(f"{name} {typ}" for name, typ, _ in fields)
                db.execute(f"CREATE TABLE {table} ({columns})")
                marks = ", ".join("?" for _ in fields)
                db.executemany(f"INSERT INTO {table} VALUES ({marks})", business[table])
            for table, names in meta.items():
                columns = names.split()
                db.execute(f"CREATE TABLE {table} ({', '.join(columns)})")
                marks = ", ".join("?" for _ in columns)
                db.executemany(
                    f"INSERT INTO {table} VALUES ({marks})",
                    (row for _, row in metadata_rows(table)),
                )
            for m in METRICS:
                db.execute(f"CREATE VIEW metric_{m['id']} AS {m['source']}")
            training_view = (ROOT / "sql/07_training_completions.sql").read_text()
            db.execute(training_view.replace(PREFIX, ""))
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                raise RuntimeError("Snapshot failed SQLite integrity check")
        finally:
            db.close()
        staged.replace(out)


if __name__ == "__main__":
    build(ROOT / "prototype" / "workforce.sqlite3")
