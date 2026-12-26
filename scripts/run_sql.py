"""Apply named repo SQL files to the isolated demo schema."""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "prototype"))
os.environ.setdefault("ATLAS_DATA_MODE", "live")
from store import execute

if __name__ == "__main__":
    for filename in sys.argv[1:]:
        path = ROOT / "sql" / filename
        for i, statement in enumerate(path.read_text().split(";"), 1):
            if statement.strip():
                rows = execute(statement.strip())
                print(f"{filename} #{i}: {rows or 'OK'}", flush=True)
