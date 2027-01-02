import logging
import os
import threading
import time

from flask import Flask, jsonify, request, send_from_directory, session
from catalog import neighborhood, registry
from evaluations import evaluate
from onboarding import registration
from policy import CLEANUP, FANOUT, HEADCOUNT, PERSONAS, QUESTIONS, run
from semantics import METRICS, metric_sql
from store import DATA_MODE, execute, PREFIX
from offline import local_sql
from questions import EXAMPLES, EXPENSES, ask
import contributions

app = Flask(__name__, static_folder="static")
app.secret_key = os.environ.get("ATLAS_SESSION_KEY") or os.urandom(32)
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
cache_lock = threading.Lock()
cache_data = None
cache_time = 0


def load_registry(refresh=False):
    global cache_time, cache_data
    with cache_lock:
        if refresh or cache_data is None or time.monotonic() - cache_time > 45:
            cache_data = registry()
            cache_time = time.monotonic()
        return cache_data


@app.get("/")
def home():
    return send_from_directory(app.static_folder, "home.html")


@app.get("/orders.html")
def orders():
    return send_from_directory(app.static_folder, "orders.html")


@app.get("/workforce.html")
def workforce():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/api/mode")
def mode():
    return DATA_MODE, 200, {"Content-Type": "text/plain", "Cache-Control": "no-store"}


@app.get("/api/catalog")
def catalog():
    contract = session.get("contribution")
    data = contributions.registry_with(
        load_registry(request.args.get("refresh") == "1"), contract
    )
    metrics = [dict(**m, ddl=metric_sql(m)) for m in METRICS]
    if contract and contract["metric"]:
        metrics.append(contributions.metric_definition(contract))
    return jsonify(
        **data,
        mode=DATA_MODE,
        source="workforce.sqlite3" if DATA_MODE == "offline" else PREFIX[:-1],
        employees=execute(
            "SELECT employee_id,name,employment_status FROM employees ORDER BY employee_id"
        ),
        metrics=metrics,
        contribution=contract,
        contribution_template=contributions.EXAMPLE,
        personas=PERSONAS,
        examples=EXAMPLES,
        questions={k: v[0] for k, v in QUESTIONS.items()},
    )


@app.get("/api/graph/<employee_id>")
def graph(employee_id):
    return jsonify(
        neighborhood(
            contributions.registry_with(load_registry(), session.get("contribution")),
            employee_id,
        )
    )


@app.post("/api/contributions/<action>")
def contribute(action):
    if action not in ("validate", "publish"):
        raise ValueError("Unknown contribution operation.")
    contract, checks = contributions.validate(
        request.get_json(silent=True), load_registry()
    )
    if action == "publish":
        previous = session.get("contribution")
        if previous and previous != contract:
            raise ValueError(
                "Reset your current preview before publishing another definition."
            )
        session["contribution"] = contract
    return jsonify(manifest=contract, checks=checks, published=action == "publish")


@app.delete("/api/contributions")
def clear_contribution():
    session.pop("contribution", None)
    return jsonify(cleared=True)


@app.get("/api/contributions/metric")
def contribution_metric():
    contract = session.get("contribution")
    if not contract or not contract["metric"]:
        raise ValueError("Publish a preview metric first.")
    sql = contributions.metric_definition(contract)["query"]
    return jsonify(rows=execute(sql), sql=sql)


ANALYSIS = {
    "cleanup": CLEANUP,
    "headcount": HEADCOUNT,
    "fanout": FANOUT,
    "expenses": EXPENSES,
}


@app.get("/api/analysis/<name>")
def analysis(name):
    if name not in ANALYSIS:
        raise ValueError("Unknown analysis")
    sql = ANALYSIS[name]
    return jsonify(
        sql=local_sql(sql) if DATA_MODE == "offline" else sql, rows=execute(sql)
    )


@app.post("/api/ask")
def ask_question():
    body = request.get_json(silent=True)
    question = body.get("question") if isinstance(body, dict) else None
    if not isinstance(question, str) or not 1 <= len(question.strip()) <= 400:
        raise ValueError("Enter a question of up to 400 characters.")
    result = ask(question.strip())
    if result["supported"] and DATA_MODE == "offline":
        result["sql"] = local_sql(result["sql"])
    return jsonify(result)


@app.get("/api/scenario")
def scenario():
    result = run(request.args.get("persona"), request.args.get("question"))
    if DATA_MODE == "offline" and result["sql"]:
        result["sql"] = local_sql(result["sql"])
    return jsonify(result)


@app.post("/api/evals")
def evals():
    return jsonify(results=evaluate())


@app.get("/api/registration")
def onboarding():
    return jsonify(registration())


@app.errorhandler(ValueError)
def bad(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(Exception)
def failure(error):
    from werkzeug.exceptions import HTTPException

    if isinstance(error, HTTPException):
        return jsonify(error=error.name), error.code
    logging.exception("Request failed")
    if DATA_MODE == "offline":
        return jsonify(
            error="Local query failed. Check the workforce snapshot and local server log."
        ), 503
    return jsonify(
        error="The warehouse request failed. Check app logs, warehouse availability and Unity Catalog grants, then refresh."
    ), 503
