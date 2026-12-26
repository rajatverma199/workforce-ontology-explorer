"""Read the two onboarding versions from Delta while time travel is available."""

import json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from catalog import TABLES
from store import DATA_MODE, execute

ROOT = Path(__file__).parent


def registration():
    archived = json.loads((ROOT / "registration.json").read_text())
    sql = (ROOT / "register_expense.sql").read_text()
    if DATA_MODE == "offline":
        return dict(sql=sql, evidence=archived, source="Saved Delta version capture")
    columns = {
        "objects": "object_type_id,name,domain",
        "relationships": "source_type,predicate,target_type",
    }

    def read(item):
        key, stage, i = item
        version = int(archived[key]["versions"][i])
        rows = execute(
            f"SELECT {columns[key]} FROM {TABLES[key]} VERSION AS OF {version} ORDER BY 1,2"
        )
        return key, stage, rows

    evidence = {k: {"versions": v["versions"]} for k, v in archived.items()}
    try:
        work = [
            (k, stage, i)
            for k in columns
            for i, stage in enumerate(("before", "after"))
        ]
        with ThreadPoolExecutor(max_workers=4) as pool:
            for key, stage, rows in pool.map(read, work):
                evidence[key][stage] = rows
        source = "Live Delta time travel"
    except RuntimeError as error:
        # Expired Delta history still has the verified read-only capture from setup.
        if not any(
            s in str(error).lower()
            for s in (
                "time travel",
                "version_not_found",
                "filenotfound",
                "file_not_exist",
                "historical",
                "delta_file_not_found",
                "cannot_time_travel",
                "versionnotfound",
            )
        ):
            raise
        evidence = archived
        source = "Saved Delta version capture"
    return dict(
        sql=sql,
        evidence=evidence,
        source=source,
    )
