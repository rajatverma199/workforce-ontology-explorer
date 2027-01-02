# Ontology Explorer

**[Open the live explorer](https://ontology-explorer.rajver.chatgpt.site/)**

What makes a business answer trustworthy? You need to know which records belong together, what each measure counts, and whether the person asking can use the evidence.

Ontology Explorer lets you inspect those decisions. Start with a business question, follow the connected records, and change the conditions under which the answer is allowed.

## Explore a domain

| Interactive example | Business question | What to try |
| --- | --- | --- |
| [Order to Cash](https://ontology-explorer.rajver.chatgpt.site/orders.html) | How much of a shipped order is overdue? | Trace a split shipment, read a billing hold note, then simulate a late payment feed. [Model and walkthrough](docs/order-to-cash.md) |
| [Workforce Graph](https://ontology-explorer.rajver.chatgpt.site/workforce.html) | Which former employees still have paid licenses? | Follow assignments to applications, inspect the SQL, then compare access decisions across roles. [Model and walkthrough](docs/workforce.md) |

Both examples use fictional records as of 1 December 2026. The public demos run in the browser without signing in or sending questions to an AI service.

## How the layers work together

| Layer | Question it answers |
| --- | --- |
| Catalog and glossary | What does this object mean, where does it come from, and who owns it? |
| Ontology | Which types of objects can relate to each other, and through which keys? |
| Knowledge graph | Which specific records are connected in this case? |
| Semantic definitions | What is the unit of analysis, and how do we avoid counting the same event twice? |
| Governance | Which evidence can this role use, and when should the system withhold a result? |

The examples share a [domain selector](prototype/static/home.html). Each has its own model and execution path. Order to Cash builds a graph in JavaScript from [synthetic document tables](prototype/static/orders/fixtures.mjs). Workforce Graph uses [Python and SQLite](prototype/app.py) with a browser worker for the hosted edition. Neither requires a graph database.

The access rules are teaching simulations. All synthetic source records ship with the public site. Production use would require authenticated identities, enforcement at the data source, and operational monitoring.

## Run locally

Use Python 3.12 and [uv](https://docs.astral.sh/uv/) from the project root.

```sh
uv venv --python 3.12 .venv
uv pip install -r prototype/requirements.txt
.venv/bin/gunicorn --chdir prototype --bind 127.0.0.1:8785 --threads 8 app:app
```

Open [Ontology Explorer](http://127.0.0.1:8785/). After setup the demo runs offline. The macOS launcher opens Workforce Graph directly. Its optional [Databricks backend](docs/databricks.md) is separate from the browser demo.

## Verify and build

Use Node.js 22 or later for the order tests. The Python suite and governance evaluations exercise the workforce model.

```sh
node --test tests/orders.test.mjs
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python prototype/evaluations.py
```

To build the static edition, install npm and curl and run the following commands. The build downloads Pyodide and verifies the SQLite and decimal packages against its lockfile.

```sh
.venv/bin/python scripts/build_site.py
.venv/bin/python -m http.server 8794 --bind 127.0.0.1 --directory .site-build/ontology-explorer/dist
```

Open the [static edition](http://127.0.0.1:8794/). The workforce worker starts only when you open that example.
