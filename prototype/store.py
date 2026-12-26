"""Statement Execution with server-side unified authentication and bounded waits."""

import os
import time
from functools import lru_cache


CATALOG = "workspace"
SCHEMA = "employee_ontology_demo"
PREFIX = f"{CATALOG}.{SCHEMA}."
WAREHOUSE = os.getenv("DATABRICKS_WAREHOUSE_ID")


DATA_MODE = os.environ.get(
    "ATLAS_DATA_MODE", "live" if os.getenv("DATABRICKS_APP_NAME") else "offline"
)
if DATA_MODE not in {"offline", "live"}:
    raise ValueError("ATLAS_DATA_MODE must be offline or live")


@lru_cache(maxsize=1)
def client():
    if DATA_MODE != "live":
        raise RuntimeError("Databricks access is disabled in offline mode")
    if not WAREHOUSE:
        raise RuntimeError("Set DATABRICKS_WAREHOUSE_ID to use live mode")
    from databricks.sdk import WorkspaceClient

    return WorkspaceClient()


def execute(sql, params=None):
    if DATA_MODE == "offline":
        from offline import query

        return query(sql, params)

    from databricks.sdk.service.sql import StatementParameterListItem

    service = client().statement_execution
    result = service.execute_statement(
        warehouse_id=WAREHOUSE,
        catalog=CATALOG,
        schema=SCHEMA,
        statement=sql,
        wait_timeout="30s",
        parameters=[
            StatementParameterListItem(name=k, value=v)
            for k, v in (params or {}).items()
        ],
    )
    deadline = time.monotonic() + 150
    while result.status.state.value in ("PENDING", "RUNNING"):
        if time.monotonic() >= deadline:
            service.cancel_execution(result.statement_id)
            raise TimeoutError("Warehouse statement exceeded its time limit")
        time.sleep(1)
        result = service.get_statement(result.statement_id)
    if result.status.state.value != "SUCCEEDED":
        raise RuntimeError(str(result.status.error))
    if not result.result or not result.manifest or not result.manifest.schema:
        return []
    names = [c.name for c in result.manifest.schema.columns or []]
    rows = []
    chunk = result.result
    while chunk:
        rows.extend(dict(zip(names, row)) for row in chunk.data_array or [])
        if chunk.next_chunk_index is None:
            break
        chunk = service.get_statement_result_chunk_n(
            result.statement_id, chunk.next_chunk_index
        )
    return rows
