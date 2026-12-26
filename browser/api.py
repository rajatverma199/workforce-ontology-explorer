"""Browser adapter for the same offline Python modules used by Flask."""

import json
from pathlib import Path
from urllib.parse import parse_qsl

import contributions
from catalog import neighborhood
from evaluations import evaluate
from offline import local_sql
from onboarding import registration
from policy import run
from questions import ask
from store import execute

base = json.loads(Path("catalog.json").read_text())
preview = None


def dispatch(path, method="GET", body=None):
    global preview
    route, _, query = path.partition("?")
    data = contributions.registry_with(base, preview)
    if route == "catalog":
        metrics = list(base["metrics"])
        if preview and preview["metric"]:
            metrics.append(contributions.metric_definition(preview))
        return dict(data, contribution=preview, metrics=metrics)
    if route.startswith("graph/"):
        return neighborhood(data, route.split("/")[1])
    if route == "registration":
        return registration()
    if route == "evals":
        return dict(results=evaluate())
    if route == "ask":
        result = ask(body["question"].strip())
    elif route == "scenario":
        result = run(**dict(parse_qsl(query)))
    elif route in ("contributions/validate", "contributions/publish"):
        manifest, checks = contributions.validate(body, base)
        publish = route.endswith("/publish")
        if publish:
            preview = manifest
        return dict(manifest=manifest, checks=checks, published=publish)
    elif route == "contributions" and method == "DELETE":
        preview = None
        return dict(cleared=True)
    elif route == "contributions/metric" and preview and preview["metric"]:
        sql = contributions.metric_definition(preview)["query"]
        return dict(rows=execute(sql), sql=sql)
    else:
        raise ValueError("Unsupported demo request.")
    if result.get("sql"):
        result["sql"] = local_sql(result["sql"])
    return result


def request_json(payload):
    try:
        return json.dumps({"data": dispatch(**json.loads(payload))})
    except ValueError as exc:
        return json.dumps({"error": str(exc)})
