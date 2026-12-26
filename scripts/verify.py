"""Verify the deployed data, registered graph, metric results and simulated policy."""

from run_sql import ROOT, execute
from catalog import neighborhood, registry
from evaluations import evaluate


def main():
    data = registry()
    graph = neighborhood(data, "E001")
    assert sum(e["predicate"] == "SUBMITS_EXPENSE" for e in graph["edges"]) == 2, (
        "Missing expense links"
    )
    assert all("gross_pay" not in node for node in graph["nodes"])
    validation = (ROOT / "sql" / "06_validate.sql").read_text().strip().rstrip(";")
    checks = execute(validation)
    for row in checks:
        print("PASS" if int(row["violations"]) == 0 else "FAIL", row["check_name"])
    results = evaluate()
    for row in results:
        print("PASS" if row["passed"] else "FAIL", row["case_id"])
    return all(int(row["violations"]) == 0 for row in checks) and all(
        r["passed"] for r in results
    )


if __name__ == "__main__":
    raise SystemExit(0 if main() else 1)
