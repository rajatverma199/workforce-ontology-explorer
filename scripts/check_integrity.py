"""Generate named zero-violation assertions for the frozen snapshot."""

from pathlib import Path
from build_sql import objects

checks = []


def add(name, body):
    checks.append(
        f"SELECT '{name}' AS check_name, COUNT(*) AS violations FROM ({body}) issues"
    )


for obj, tbl, _, _, fields in objects:
    pk = fields[0][0]
    add(
        f"{tbl}: unique {pk}",
        f"SELECT {pk} FROM {tbl} GROUP BY {pk} HAVING COUNT(*)<>1",
    )
    for n, _, _ in fields[1:]:
        target = {
            "employee_id": ("employees", "employee_id"),
            "department_id": ("departments", "department_id"),
            "manager_id": ("employees", "employee_id"),
            "app_id": ("applications", "app_id"),
        }.get(n)
        if target:
            pt, pc = target
            add(
                f"{tbl}: valid {n}",
                f"SELECT s.{n} FROM {tbl} s LEFT JOIN {pt} t ON t.{pc}=s.{n} WHERE s.{n} IS NOT NULL AND t.{pc} IS NULL",
            )
add(
    "employment dates and states",
    """SELECT employee_id FROM employees WHERE employment_status NOT IN ('Active','Terminated')
 OR (employment_status='Active' AND termination_date IS NOT NULL)
 OR (employment_status='Terminated' AND termination_date IS NULL)
 OR termination_date<hire_date OR termination_date>DATE '2026-12-01' OR hire_date>DATE '2026-12-01'""",
)
add(
    "assignment state",
    "SELECT device_id FROM devices WHERE status NOT IN ('Assigned','In stock') OR (status='Assigned')<>(employee_id IS NOT NULL)",
)
add(
    "payroll grain",
    "SELECT employee_id,pay_period FROM payroll GROUP BY employee_id,pay_period HAVING COUNT(*)>1",
)
add(
    "valid license costs",
    "SELECT license_id FROM app_licenses WHERE monthly_cost<0 OR status NOT IN ('Active','Revoked')",
)
add(
    "expense dates and currency",
    "SELECT expense_id FROM expenses WHERE currency<>'USD' OR amount<0 OR expense_date>DATE '2026-12-01' OR status NOT IN ('Approved','Pending')",
)
add(
    "payroll dates and currency",
    "SELECT payroll_id FROM payroll WHERE currency<>'USD' OR gross_pay<0 OR pay_period>DATE '2026-12-01'",
)
add("acyclic reporting lines", "SELECT id FROM reporting WHERE cycle")
prefix = """WITH RECURSIVE reporting(id,manager_id,path,cycle) AS (
 SELECT employee_id,manager_id,array(employee_id),false FROM employees
 UNION ALL
 SELECT r.id,e.manager_id,concat(r.path,array(e.employee_id)),array_contains(r.path,e.employee_id)
 FROM reporting r JOIN employees e ON e.employee_id=r.manager_id WHERE NOT r.cycle
)
"""
(Path(__file__).resolve().parents[1] / "sql/06_validate.sql").write_text(
    prefix + "\nUNION ALL\n".join(checks) + ";\n"
)
