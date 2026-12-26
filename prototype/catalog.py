"""Project the registered types and joins onto safe instance labels at read time."""

import json
import re
from concurrent.futures import ThreadPoolExecutor
from store import PREFIX, execute

TABLES = {
    "objects": "ontology_object_types",
    "properties": "ontology_properties",
    "relationships": "ontology_relationship_types",
    "actions": "ontology_action_types",
}


def registry():
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = pool.map(
            lambda t: execute("SELECT * FROM " + t + " ORDER BY 1, 2"), TABLES.values()
        )
        data = dict(zip(TABLES, results))
    for p in data["properties"]:
        p["synonyms"] = json.loads(p["synonyms"])
    return data


def ident(name):
    if not re.fullmatch(r"[A-Za-z_][A-Za-z_0-9]*", name):
        raise ValueError("Invalid catalog identifier")
    return name


def graph_query(data):
    sources = {}
    for obj in data["objects"]:
        typ = ident(obj["object_type_id"])
        table = obj["source_table"]
        if not table.startswith(PREFIX):
            raise ValueError("Object source outside demo schema")
        tbl = ident(table[len(PREFIX) :])
        pk = ident(obj["primary_key"])
        props = [
            p["source_column"]
            for p in data["properties"]
            if p["object_type_id"] == typ and p["sensitivity"] == "internal"
        ]
        # Only display explicitly public-to-this-demo labels and stable IDs.
        label = next((c for c in ("name", "device_type") if c in props), pk)
        sources[typ] = (tbl, pk, label)
    selects = []
    for r in data["relationships"]:
        st, tt = ident(r["source_type"]), ident(r["target_type"])
        s, sp, sl = sources[st]
        t, tp, tl = sources[tt]
        pred = ident(r["predicate"])
        selects.append(f"""SELECT '{st}' AS source_type, s.{sp} AS source_id, s.{sl} AS source_label,
'{pred}' AS predicate, '{tt}' AS target_type, t.{tp} AS target_id, t.{tl} AS target_label
FROM {s} s JOIN {t} t ON s.{ident(r["source_key"])}=t.{ident(r["target_key"])}""")
    return "\nUNION ALL\n".join(selects)


def neighborhood(data, employee_id):
    employee = execute(
        "SELECT employee_id,name,job_title,employment_status FROM employees WHERE employee_id=:id",
        {"id": employee_id},
    )
    if not employee:
        raise ValueError("Unknown employee")
    query = graph_query(data)
    # Follow outgoing links one hop plus the application records behind licenses.
    rows = execute(
        f"""WITH edges AS ({query}), direct AS
(SELECT * FROM edges WHERE source_type='Employee' AND source_id=:id)
SELECT * FROM direct UNION ALL SELECT e.* FROM edges e WHERE e.source_type='AppLicense'
AND EXISTS (SELECT 1 FROM direct d WHERE d.target_type=e.source_type AND d.target_id=e.source_id)""",
        {"id": employee_id},
    )
    anchor = "Employee:" + employee_id
    nodes = {
        anchor: dict(
            id=anchor, label=employee[0]["name"], type="Employee", record=employee[0]
        )
    }
    edges = []
    for r in rows:
        pair = []
        for side in ("source", "target"):
            typ = r[side + "_type"]
            key = typ + ":" + r[side + "_id"]
            nodes.setdefault(key, dict(id=key, label=r[side + "_label"], type=typ))
            pair.append(key)
        edges.append(dict(source=pair[0], target=pair[1], predicate=r["predicate"]))
    return dict(nodes=list(nodes.values()), edges=edges, anchor=anchor)
