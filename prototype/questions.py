"""Interpret supported workforce questions and execute their reviewed SQL."""

import re
from decimal import Decimal

from policy import CLEANUP, FANOUT
from store import execute

EXAMPLES = {
    "cleanup": "Which former employees still hold paid licenses?",
    "devices": "Which active employees have no devices assigned?",
    "headcount": "How many active employees are in Engineering?",
    "expenses": "How much has each department claimed?",
    "fanout": "What happens when license and expense rows are joined?",
}
EXPENSES = """SELECT department, MEASURE(expense_usd) AS expense_usd
FROM metric_expenses GROUP BY department ORDER BY department"""
WORKERS = r"(?:employees?|workers?|people|staff|hires?)"
PATTERNS = {
    "devices": [
        rf"(?:which |list |show |who among |how many )?(?:active |current |employed ){WORKERS} (?:have |has |with |are |who have )?(?:no |without |missing |lack |lack an? |do not have |don't have |have no )(?:an? |any )?(?:assigned )?(?:devices?|hardware)(?: assigned(?: to them)?)?",
        rf"(?:who|which {WORKERS}) (?:is |are )?(?:active|currently employed) (?:and |but )?(?:has no|without|lacks) (?:assigned )?devices?",
    ],
    "cleanup": [
        rf"(?:which |list |show |do any |are there any )?(?:former|terminated|offboarded|inactive) {WORKERS} (?:who |that )?(?:still )?(?:have|hold|retain|use|with) (?:any )?(?:active |paid |software |app )*licen[cs]es?(?: and (?:how much do they cost|what do they cost)(?: (?:monthly|per month))?)?",
        r"(?:are we still paying|what are we still paying|do we still pay) for (?:software|licenses|licences) (?:for|used by) (?:former employees|people who (?:have )?left)",
        r"who (?:still has|still holds) (?:paid |active )?(?:software )?licen[cs]es after (?:leaving|termination|offboarding)",
        r"(?:how much (?:are we spending|do we spend|are we paying)(?: monthly| per month)? (?:on|for) (?:active |paid |software )*licen[cs]es? (?:held by|for|assigned to) (?:former|terminated|offboarded) (?:employees|workers))",
    ],
    "headcount": [
        rf"how many (?:active|current) {WORKERS}(?: (?:are there|are|do we have|work|are working))?",
        r"(?:what is |what's |show |give me )?(?:the |our )?(?:active )?(?:headcount|workforce size)",
    ],
    "expenses": [
        r"how much has each department claimed",
        r"(?:show |what is |what's )?(?:total )?(?:expense spend|expenses|expense amounts?|claimed spend)(?: by department)?",
    ],
    "fanout": [
        r"what happens when license and expense rows are joined",
        r"(?:show|explain) (?:the )?(?:license and expense )?(?:join )?fanout",
    ],
}
DEPARTMENTS = {d.lower(): d for d in ("Engineering", "People", "Finance")}


def interpret(question):
    text = " ".join(question.casefold().replace("’", "'").strip(" .?!\n\t").split())
    text = re.sub(r"^(?:(?:could|can) you (?:please )?|please )", "", text)
    scope = re.search(
        r" (?:in|for|within) (?:the )?(engineering|people|finance)(?: department| team)?$",
        text,
    )
    department = DEPARTMENTS[scope[1]] if scope else None
    if scope:
        text = text[: scope.start()]
    grouped = text.endswith(" by department")
    for intent, patterns in PATTERNS.items():
        if department and intent not in {"devices", "headcount", "expenses"}:
            continue
        candidate = (
            text.removesuffix(" by department") if intent == "headcount" else text
        )
        if any(re.fullmatch(p, candidate) for p in patterns):
            return intent, department, grouped
    return None, None, False


def ask(question, query=execute):
    intent, department, grouped = interpret(question)
    if not intent:
        return dict(
            answer="I don’t have a reviewed query for that question. Try the examples for device coverage, headcount, license cleanup or expenses.",
            supported=False,
        )
    params = {"department": department} if department else {}
    scope = f" in {department}" if department else ""
    if intent == "devices":
        sql = """WITH active_workers AS (
    SELECT e.employee_id, e.name AS employee, d.name AS department
    FROM employees e JOIN departments d ON d.department_id=e.department_id
    WHERE e.employment_status='Active'"""
        if department:
            sql += " AND d.name=:department"
        sql += """
), missing AS (
    SELECT * FROM active_workers e WHERE NOT EXISTS (
        SELECT 1 FROM devices a WHERE a.employee_id=e.employee_id AND a.status='Assigned'
    )
)
SELECT population.active_count, missing.employee_id, missing.employee, missing.department
FROM (SELECT COUNT(*) AS active_count FROM active_workers) population
LEFT JOIN missing ON 1=1 ORDER BY missing.employee_id"""
        coverage = query(sql, params)
        active_count = int(coverage[0]["active_count"])
        rows = [
            {k: v for k, v in r.items() if k != "active_count"}
            for r in coverage
            if r["employee_id"] is not None
        ]
        answer = f"{len(rows)} of {active_count} active employees{scope} have no assigned device."
        path = "Employee → ASSIGNED_DEVICE → Device"
    elif intent == "headcount":
        by_department = department or grouped
        sql = (
            "SELECT "
            + ("department, " if by_department else "")
            + "MEASURE(active_headcount) AS active_headcount FROM metric_workforce"
        )
        if department:
            sql += " WHERE department=:department"
        if by_department:
            sql += " GROUP BY department ORDER BY department"
        rows = query(sql, params)
        n = sum(int(r["active_headcount"]) for r in rows)
        answer = f"{n} active employees{scope} in the snapshot."
        path = "Employee → BELONGS_TO → Department"
    elif intent == "cleanup":
        sql = CLEANUP
        rows = query(sql)
        spend = sum(Decimal(str(r["monthly_usd"])) for r in rows)
        if len(rows) == 1:
            answer = f"{rows[0]['employee']} left the company and still holds paid licenses for {rows[0]['applications']} applications, costing ${spend:,.2f} per month."
        else:
            answer = f"{len(rows)} former employees still hold paid licenses, costing ${spend:,.2f} per month."
        path = "Employee → HOLDS_LICENSE → AppLicense → LICENSE_FOR → Application"
    elif intent == "expenses":
        sql = (
            EXPENSES.replace(" GROUP BY", " WHERE department=:department GROUP BY")
            if department
            else EXPENSES
        )
        rows = query(sql, params)
        total = sum(Decimal(str(r["expense_usd"])) for r in rows)
        answer = f"Employees{scope} submitted ${total:,.2f} in claims across all approval states."
        path = "Expense ← SUBMITS_EXPENSE ← Employee → BELONGS_TO → Department"
    else:
        sql = FANOUT
        rows = query(sql)
        if rows:
            r = rows[0]
            answer = f"For {r['employee_id']}, the naive join counts ${Decimal(str(r['naive_license_usd'])):,.2f} of monthly spend. The license records total ${Decimal(str(r['correct_license_usd'])):,.2f}."
        else:
            answer = "No matching license and expense records for the fanout example."
        path = "AppLicense ← HOLDS_LICENSE ← Employee → SUBMITS_EXPENSE → Expense"
    return dict(
        supported=True,
        answer=answer,
        rows=rows,
        sql=sql,
        parameters=params,
        path=path,
        intent=intent,
    )
