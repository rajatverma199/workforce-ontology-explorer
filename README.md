# Workforce Graph

**[Try the live demo](https://workforce-ontology-explorer.rajver.chatgpt.site/)** · [Ask a workforce question](https://workforce-ontology-explorer.rajver.chatgpt.site/#semantics) · [Test access rules](https://workforce-ontology-explorer.rajver.chatgpt.site/#governance)

No sign-in or installation required. The graph opens while Python and SQLite load in your browser. Questions and preview changes stay in the current tab. Reload the page to start over.

Conversational analytics depends on more than a model’s ability to generate SQL. It requires a shared understanding of the business, consistent definitions of metrics, and explicit rules governing access to information.

An **ontology** defines what business objects exist and how they relate. A **semantic layer** defines how business concepts are measured. **Governance** determines what information a user is entitled to access and how the system should respond when access is restricted.

I built Workforce Graph to demonstrate how these three capabilities come together in a working conversational analytics experience.

> Which former employees still hold paid licenses?

HR knows who left. IT knows which software assignments are active. To answer the question, we need to connect those records, decide what counts as spend, and check who can see the result.

| Layer | What it contributes to the answer |
| --- | --- |
| **Ontology** | An employee holds a license assignment for an application. The assignment carries the price and status, so a former employee can still have an active license. |
| **Semantic layer** | Monthly spend is the sum of active assignments, counted once each. Jules Fern has Relay Mail at $12 and Kepler Cloud at $48, for **$60 per month**. |
| **Governance** | In the policy simulator, an IT admin can run the license review. An employee asking the same question gets a denial before any data is read. |

That $60 is a reason to review two assignments. The data alone can’t tell us whether to revoke access.

![Ontology Explorer showing how Employee connects to departments, devices, licenses, applications, expenses and payroll](docs/ontology-explorer.png)

## Run locally

The app includes a read-only SQLite snapshot, the graph renderer, and fictional records for 12 employees across three departments. The snapshot is dated 1 December 2026. All amounts are in USD.

From the project root on macOS or Linux, use Python 3.12 and [uv](https://docs.astral.sh/uv/).

```sh
uv venv --python 3.12 .venv
uv pip install -r prototype/requirements.txt
.venv/bin/gunicorn --chdir prototype --bind 127.0.0.1:8785 --threads 8 app:app
```

Open [Workforce Graph](http://127.0.0.1:8785). After setup, the demo runs offline without an API key or cloud account. On macOS, you can also start it by double-clicking **Start Workforce Graph.command**. For the optional cloud backend, see [Databricks setup](docs/databricks.md).

## Trace an answer

1. In **Semantic Layer**, select **License cleanup** and click **Ask**. Expand **Query and parameters** to see the SQL behind the $60 total.
2. Click **Explore Jules Fern** to follow the two assignments. Switch to **Type graph** to see the same relationship defined for every employee.
3. In **Governance & Evals**, test the license question as IT Admin and then Employee. Next, select Manager and ask for the team’s devices and payroll. The simulator runs only the device query for two direct reports and explains why it withheld pay.
4. Click **Run evaluations**. The ten cases check results, access decisions, and which queries ran. A denial must make zero reads. A partial response fails if it reads payroll and merely hides it from the answer.

[View the governance simulator](docs/governance.jpg)

## Try breaking the calculation

Ask **“What happens when license and expense rows are joined?”** Employee E001 has two licenses and two expense claims. Joining both sets on employee ID produces four rows, counting each license twice. The apparent monthly cost jumps from **$42 to $84**. The example shows how to total each set separately per employee before joining.

Other questions to try in **Semantic Layer** include the following.

| Question | Expected answer |
| --- | --- |
| How many active employees are in Engineering? | 5 |
| Which active employees have no devices assigned? | 0 of 10 |
| How much has each department claimed? | Engineering $280, Finance $110, People $80, including pending claims |

## Extend the ontology

In **Object Registry**, replay the registration of Expense. The claims already existed. Registering the object and its employee relationship lets the explorer draw a seventh node without changing the graph code.

Use **Add object** to try the same idea with course completions. Select `employee_id` as the primary key and click **Validate definition**. Validation fails because one employee completed two courses. Choose `completion_id`, validate again, and select **Publish to demo**. The graph now has eight types. Under **View metric → Run session metric**, Learning hours totals 5 for Engineering, 4 for Finance, and 2 for People.

This preview lives in your browser session. **Reset preview** removes it. The [contribution API](docs/databricks.md#contribution-api) accepts the same JSON definition.

## How it works and where it stops

- [The registry](prototype/catalog.py) describes objects, properties, and relationships. Flask uses the registered join keys to build an employee’s graph from relational tables. The browser renders it with [Viz.js](prototype/static/vendor/VIZ-LICENSE).
- [Metric definitions](prototype/semantics.py) specify what each row represents, how to aggregate it, and which dimensions to use. SQLite uses the same aggregate expressions as the Databricks metric views.
- [Question handling](prototype/questions.py) matches supported wording to reviewed SQL and binds filter values as parameters. Unsupported questions return guidance without running a query. There is no LLM or multi-turn chat.
- [Policy rules](prototype/policy.py) apply **only inside the governance simulator**. The explorer and question workbench are separate tools for inspecting synthetic data. A production system would need authenticated user identities and enforced data permissions across every query path.

## Build the browser demo

The [browser adapter](browser/) runs the same Python question handling, policy rules, and evaluations in a Web Worker using Pyodide. It reads the bundled SQLite snapshot. The public demo includes all synthetic records, so the simulated roles are for learning only.

After the local setup above, with npm and curl available, run the following commands to serve a static copy at [localhost:8794](http://127.0.0.1:8794/).

```sh
.venv/bin/python scripts/build_site.py
.venv/bin/python -m http.server 8794 --bind 127.0.0.1 --directory .site-build/workforce-ontology-explorer/dist
```

## Verify the demo

```sh
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python prototype/evaluations.py
```

The [tests](tests/) exercise offline operation, question handling, and session-scoped registration. The [evaluation cases](prototype/eval_cases.jsonl) include expected answers and access outcomes. To rebuild the snapshot from the [synthetic fixtures](scripts/build_sql.py), run `.venv/bin/python scripts/build_snapshot.py`.
