"""Internal contributor contract for the synthetic Learning source."""

import re

from semantics import METRICS
from store import PREFIX, execute

SOURCE = "training_completions"
COLUMNS = {
    "completion_id": ("STRING", "Stable course completion identifier"),
    "employee_id": ("STRING", "Employee who completed the course"),
    "course": ("STRING", "Course title"),
    "hours": ("INT", "Hours completed"),
}
MEASURES = {"hours": "SUM(t.hours)", "count": "COUNT(*)"}
EXAMPLE = {
    "version": 1,
    "object": "TrainingCompletion",
    "domain": "HR",
    "owner": "People Learning",
    "grain": "One completed course per employee per completion record.",
    "source": SOURCE,
    "primary_key": "completion_id",
    "join": {
        "from": "Employee.employee_id",
        "predicate": "COMPLETED_TRAINING",
        "to": "employee_id",
    },
    "metric": {"name": "Learning hours", "measure": "hours", "dimension": "department"},
}


def text(value, field, limit=120):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
        raise ValueError(f"Enter {field} (up to {limit} characters).")
    return value.strip()


def validate(body, registry):
    if not isinstance(body, dict) or set(body) != set(EXAMPLE):
        raise ValueError("Use the version 1 contribution manifest shown in the form.")
    if body["version"] != 1 or body["source"] != SOURCE:
        raise ValueError("Select the available Learning source and manifest version 1.")
    obj = text(body["object"], "an object identifier", 48)
    if not re.fullmatch(r"[A-Z][a-zA-Z0-9]*", obj):
        raise ValueError("Use an object identifier such as TrainingCompletion.")
    if obj.casefold() in {o["object_type_id"].casefold() for o in registry["objects"]}:
        raise ValueError("This object already exists. Choose a new identifier.")
    owner, grain = (
        text(body["owner"], "the owning team"),
        text(body["grain"], "the record grain", 240),
    )
    if body["domain"] not in ("HR", "IT", "Finance"):
        raise ValueError("Choose a registered domain.")
    pk = body["primary_key"]
    join = body["join"]
    if (
        not isinstance(join, dict)
        or set(join) != set(EXAMPLE["join"])
        or join["from"] != "Employee.employee_id"
    ):
        raise ValueError("Choose the Employee.employee_id relationship.")
    fk = join["to"]
    if pk not in ("completion_id", "employee_id") or fk not in (
        "completion_id",
        "employee_id",
    ):
        raise ValueError("Choose keys from the source columns.")
    pred = text(join["predicate"], "a relationship predicate", 48)
    if not re.fullmatch(r"[A-Z][A-Z0-9_]*", pred):
        raise ValueError("Use uppercase letters and underscores for the predicate.")
    if any(
        r["source_type"] == "Employee" and r["predicate"] == pred
        for r in registry["relationships"]
    ):
        raise ValueError("Employee already has a relationship with this predicate.")
    m = body["metric"]
    if m is not None:
        if (
            not isinstance(m, dict)
            or set(m) != set(EXAMPLE["metric"])
            or m["measure"] not in ("hours", "count")
            or m["dimension"] != "department"
        ):
            raise ValueError("Choose a supported measure grouped by department.")
        label = text(m["name"], "a metric name", 64)
        if label.casefold() in {metric["title"].casefold() for metric in METRICS}:
            raise ValueError("This metric name is already registered.")
        m = dict(name=label, measure=m["measure"], dimension="department")
    # Only the enumerated source columns above can appear in SQL identifiers.
    row = execute(f"""SELECT COUNT(*) AS total, COUNT(DISTINCT t.{pk}) AS distinct_keys,
        COUNT(e.employee_id) AS matched FROM training_completions t
        LEFT JOIN employees e ON e.employee_id=t.{fk}""")[0]
    total = int(row["total"])
    if not total or int(row["distinct_keys"]) != total:
        raise ValueError(
            f"{pk} must identify every source row uniquely. Try completion_id."
        )
    if int(row["matched"]) != total:
        raise ValueError(
            f"{fk} does not resolve every row to one Employee. Try employee_id."
        )
    contract = dict(
        body,
        object=obj,
        owner=owner,
        grain=grain,
        join=dict(join, predicate=pred),
        metric=m,
    )
    return contract, [
        f"{total} unique {pk} values",
        f"{total} of {total} source rows join to Employee",
        "Object and predicate identifiers are available",
    ]


def registry_with(data, contract):
    if not contract:
        return data
    c = contract
    obj = c["object"]
    relationship = dict(
        relationship_id="contributor_" + obj,
        source_type="Employee",
        target_type=obj,
        source_key="employee_id",
        target_key=c["join"]["to"],
        predicate=c["join"]["predicate"],
        cardinality="one-to-many",
        description=c["grain"],
        inverse_predicate="COMPLETED_BY",
    )
    props = [
        dict(
            object_type_id=obj,
            property_name=name,
            source_column=name,
            data_type=typ,
            description=description,
            nullable=False,
            sensitivity="internal",
            synonyms=[],
        )
        for name, (typ, description) in COLUMNS.items()
    ]
    return dict(
        data,
        objects=[
            *data["objects"],
            dict(
                object_type_id=obj,
                name=obj,
                domain=c["domain"],
                description=c["grain"],
                owner=c["owner"],
                status="Session preview",
                version=1,
                source_table=PREFIX + SOURCE,
                primary_key=c["primary_key"],
            ),
        ],
        relationships=[*data["relationships"], relationship],
        properties=[*data["properties"], *props],
    )


def metric_definition(c):
    m = c["metric"]
    source = f"""FROM training_completions t JOIN employees e ON t.{c["join"]["to"]}=e.employee_id
JOIN departments d ON e.department_id=d.department_id"""
    expr = MEASURES[m["measure"]]
    sql = f"SELECT d.name AS department, {expr} AS value\n{source}\nGROUP BY d.name ORDER BY d.name"
    return dict(
        id="contributor_metric",
        title=m["name"],
        domain=c["domain"],
        grain=c["grain"],
        description=f"{m['name']} by employee department.",
        path=f"{c['object']} → Employee → Department",
        dimensions=["department"],
        synonyms=[],
        source=source,
        expression=expr,
        query=sql,
        preview=True,
    )
