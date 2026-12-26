"""Evaluate result bags and permission outcomes. Denials must perform zero reads."""

import json
from collections import Counter
from decimal import Decimal, InvalidOperation
from pathlib import Path
from policy import FANOUT, run
from store import execute


def normalized(value):
    try:
        return Decimal(str(value)).normalize()
    except InvalidOperation:
        return value


def bag(rows):
    return Counter(
        tuple(sorted((k, normalized(v)) for k, v in row.items())) for row in rows
    )


def evaluate(query=execute):
    cases = [
        json.loads(line)
        for line in (Path(__file__).parent / "eval_cases.jsonl")
        .read_text()
        .splitlines()
    ]
    results = []
    for c in cases:
        calls = []

        def traced(sql):
            calls.append(sql)
            return query(sql)

        if c["case_id"] == "fanout":
            res = dict(outcome="allow", rows=traced(FANOUT), message="")
        else:
            res = run(c["persona"], c["scenario"], traced)
        good = (
            res["outcome"] == c["expected_permission_outcome"]
            and bag(res["rows"]) == bag(c["expected_result"])
            and c["expected_behavior"] in res["message"]
        )
        if c["expected_permission_outcome"] in ("partial", "deny"):
            good = good and all(
                "payroll" not in sql.lower() and "gross_pay" not in sql.lower()
                for sql in calls
            )
        if c["expected_permission_outcome"] == "deny":
            good = good and not calls
        results.append(
            dict(
                case_id=c["case_id"],
                question=c["question"],
                dimension=c["dimension"],
                passed=good,
                outcome=res["outcome"],
                reads=len(calls),
                notes=c["notes"],
            )
        )
    return results


if __name__ == "__main__":
    results = evaluate()
    for item in results:
        print("PASS" if item["passed"] else "FAIL", item["case_id"], item["dimension"])
    raise SystemExit(0 if all(it["passed"] for it in results) else 1)
