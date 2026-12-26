"""Metric contracts. Both SQL generation and the UI read these definitions."""

from store import PREFIX

METRICS = [
    dict(
        id="workforce",
        title="Active headcount",
        domain="HR",
        grain="One worker",
        description="Distinct active workers in the 1 December 2026 snapshot.",
        synonyms=["headcount", "workforce size"],
        path="Employee → Department",
        source="SELECT e.employee_id, e.employment_status, d.name AS department FROM employees e JOIN departments d ON e.department_id = d.department_id",
        dimensions=["department", "employment_status"],
        measure="active_headcount",
        expression="COUNT(DISTINCT CASE WHEN employment_status = 'Active' THEN employee_id END)",
    ),
    dict(
        id="licenses",
        title="Monthly license spend",
        domain="IT",
        grain="One license assignment",
        description="Recurring USD cost of active software assignments, including those held by former employees.",
        synonyms=["software spend", "license cost"],
        path="Department ← Employee → AppLicense → Application",
        source="""SELECT l.license_id, e.employee_id, e.name AS employee, e.employment_status,
       d.name AS department, a.name AS application, l.status, l.monthly_cost
FROM app_licenses l JOIN employees e ON e.employee_id = l.employee_id
JOIN departments d ON d.department_id = e.department_id
JOIN applications a ON a.app_id = l.app_id""",
        dimensions=[
            "department",
            "employment_status",
            "employee_id",
            "employee",
            "application",
            "status",
        ],
        measure="monthly_spend_usd",
        expression="SUM(CASE WHEN status = 'Active' THEN monthly_cost ELSE 0 END)",
    ),
    dict(
        id="expenses",
        title="Expense amount",
        domain="Finance",
        grain="One submitted claim",
        description="Total claimed USD, grouped by approval state when required.",
        synonyms=["expense spend", "claim value"],
        path="Expense → Employee → Department",
        source="SELECT x.expense_id, x.amount, x.status, d.name AS department FROM expenses x JOIN employees e ON e.employee_id=x.employee_id JOIN departments d ON d.department_id=e.department_id",
        dimensions=["department", "status"],
        measure="expense_usd",
        expression="SUM(amount)",
    ),
    dict(
        id="payroll",
        title="Gross period pay",
        domain="Finance",
        grain="One employee × pay period",
        description="Gross USD earnings recorded for a pay period. A period amount does not establish an annual salary.",
        synonyms=["gross earnings", "period pay"],
        path="PayrollRecord → Employee → Department",
        source="SELECT p.payroll_id, p.employee_id, p.pay_period, p.gross_pay, d.name AS department FROM payroll p JOIN employees e ON e.employee_id=p.employee_id JOIN departments d ON d.department_id=e.department_id",
        dimensions=["department", "employee_id", "pay_period"],
        measure="gross_pay_usd",
        expression="SUM(gross_pay)",
    ),
]


def metric_sql(m):
    dims = "\n".join("  - name: " + d + "\n    expr: " + d for d in m["dimensions"])
    return (
        f"CREATE OR REPLACE VIEW {PREFIX}metric_{m['id']} WITH METRICS\nLANGUAGE YAML AS $$\n"
        f"version: 1.1\nsource: {PREFIX}fact_{m['id']}\ndimensions:\n{dims}\nmeasures:\n"
        f"  - name: {m['measure']}\n    expr: {m['expression']}\n"
        f"    synonyms: [{', '.join(m['synonyms'])}]\n$$"
    )


if __name__ == "__main__":
    from pathlib import Path

    statements = []
    for m in METRICS:
        statements.extend(
            [
                f"CREATE OR REPLACE VIEW {PREFIX}fact_{m['id']} AS\n" + m["source"],
                metric_sql(m),
            ]
        )
    (Path(__file__).resolve().parents[1] / "sql/05_semantics.sql").write_text(
        ";\n\n".join(statements) + ";\n"
    )
