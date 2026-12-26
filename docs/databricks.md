# Optional Databricks backend

The [local demo](../README.md#run-locally) includes the full experience. Use this backend to inspect the same model in Unity Catalog, run native metric views, and replay registry changes using Delta history.

## Prepare the workspace

Complete the local Python setup first. Use a Databricks CLI profile with access to a SQL warehouse and the `workspace` catalog. The scripts target `workspace.employee_ontology_demo`. Reserve that schema for this synthetic dataset. Running SQL can start compute and incur costs.

```sh
export DATABRICKS_CONFIG_PROFILE="your-profile"
databricks current-user me
databricks warehouses list
databricks schemas list workspace
export DATABRICKS_WAREHOUSE_ID="your-warehouse-id"
```

If the dedicated schema is absent, create it with `databricks schemas create employee_ontology_demo workspace`. Keep credentials in your local Databricks configuration.

## Build and verify the model

Run these commands in order from the repository root. The setup scripts default to live mode. Each statement commits independently.

```sh
.venv/bin/python scripts/run_sql.py 01_tables.sql
.venv/bin/python scripts/apply_manager_fk.py
.venv/bin/python scripts/run_sql.py 02_records.sql 03_registry.sql
.venv/bin/python scripts/run_sql.py 04_register_expense.sql 05_semantics.sql 07_training_completions.sql
.venv/bin/python scripts/verify.py
```

The [SQL files](../sql/) create seven business tables and four registry tables for objects, properties, relationships, and actions. Setup creates missing tables and inserts missing records by stable ID. It replaces four fact views, four metric views, and the training completions view. Primary and foreign keys are informational. The verification script checks graph edges, runs the [integrity checks](../sql/06_validate.sql), and executes the ten evaluation cases.

On a fresh schema, pause after `03_registry.sql` to see the six registered types. Running `04_register_expense.sql` adds Expense and its relationship to Employee. The registry replay reads the Delta versions recorded in [registration.json](../prototype/registration.json). History may differ on an existing schema. Offline mode and the fallback for expired history use the saved capture.

## Run against the warehouse

```sh
ATLAS_DATA_MODE=live .venv/bin/gunicorn --chdir prototype --bind 127.0.0.1:8786 --threads 8 --timeout 180 app:app
```

Open [the live development server](http://127.0.0.1:8786). The backend uses the Databricks SDK and Statement Execution with your configured identity. Queries can start the warehouse. The server caches registry metadata for up to 45 seconds. Use **Refresh** to reload it.

## Deploy to a Databricks App

For an existing app, bind a warehouse resource named `sql-warehouse` as specified in [app.yaml](../prototype/app.yaml). Its service principal needs warehouse use, catalog and schema use, and read access to the demo tables and views. All app queries run as this identity. Simulated personas do not change its grants.

Set the app name and a dedicated workspace destination for the source before syncing. Deploying replaces the selected app’s running version.

```sh
APP_NAME="your-demo-app"
SOURCE_DIR="/Users/your-workspace-user/workforce-graph-src"
databricks sync --exclude '__pycache__/**' --exclude 'workforce.sqlite3' prototype "$SOURCE_DIR"
databricks apps deploy "$APP_NAME" --source-code-path "/Workspace$SOURCE_DIR" --mode SNAPSHOT
databricks apps get "$APP_NAME"
```

## Contribution API

The local server and the live backend both support validating the training example. The following uses the offline port and requires `curl` and `jq`.

```sh
BASE=http://127.0.0.1:8785
curl -fsS "$BASE/api/catalog" | jq '.contribution_template' |
  curl -fsS --json @- "$BASE/api/contributions/validate"
```

Submit the same body to `POST /api/contributions/publish` to preview it. Retain the session cookie to run `GET /api/contributions/metric` or clear the preview with `DELETE /api/contributions`. The preview leaves shared tables unchanged and can expire on server restart.
