"""Run the demo's queries against the local synthetic SQLite fixture."""

import sqlite3
from contextlib import closing
from pathlib import Path

from semantics import METRICS

SNAPSHOT = (
    Path(__file__).with_name("workforce.sqlite3").resolve().as_uri()
    + "?mode=ro&immutable=1"
)


def local_sql(statement):
    # The app's closed query catalog calls named measures. SQLite uses their
    # aggregate definitions directly over identically grained source views.
    for metric in METRICS:
        statement = statement.replace(
            f"MEASURE({metric['measure']})", metric["expression"]
        )
    return statement


def query(statement, params=None):
    with closing(sqlite3.connect(SNAPSHOT, uri=True)) as db:
        db.row_factory = sqlite3.Row
        return [dict(row) for row in db.execute(local_sql(statement), params or {})]
