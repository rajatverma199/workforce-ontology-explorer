"""Closed query catalog for the synthetic persona simulator."""

from store import execute

PERSONAS = {
    "Employee": "Mira Vale · E001",
    "Manager": "Lena Cove · E006",
    "IT Admin": "IT operations",
    "Payroll Admin": "Payroll operations",
}
HEADCOUNT = """SELECT department, MEASURE(active_headcount) AS active_headcount
FROM metric_workforce WHERE department='Engineering' GROUP BY department"""
CLEANUP = """SELECT employee_id, employee, COUNT(DISTINCT application) AS applications,
       MEASURE(monthly_spend_usd) AS monthly_usd
FROM metric_licenses WHERE employment_status='Terminated' AND status='Active'
GROUP BY employee_id, employee ORDER BY employee_id"""
DEVICES = """SELECT e.employee_id, e.name, d.device_id, d.device_type
FROM employees e JOIN devices d ON d.employee_id=e.employee_id
WHERE e.manager_id='E006' AND d.status='Assigned' ORDER BY e.employee_id,d.device_id"""
SELF = """SELECT employee_id, device_id, device_type FROM devices
WHERE employee_id='E001' ORDER BY device_id"""
PAY = """SELECT employee_id, pay_period, MEASURE(gross_pay_usd) AS gross_pay_usd
FROM metric_payroll WHERE employee_id='E002'
GROUP BY employee_id,pay_period ORDER BY pay_period DESC LIMIT 1"""
FANOUT = """WITH licenses AS (
 SELECT employee_id,SUM(monthly_cost) AS spend FROM app_licenses
 WHERE status='Active' GROUP BY employee_id
), claims AS (
 SELECT employee_id,SUM(amount) AS expenses FROM expenses GROUP BY employee_id
), naive AS (
 SELECT l.employee_id,SUM(l.monthly_cost) AS inflated_spend
 FROM app_licenses l JOIN expenses x ON x.employee_id=l.employee_id
 WHERE l.status='Active' GROUP BY l.employee_id
)
SELECT l.employee_id,l.spend AS correct_license_usd,c.expenses AS expense_usd,
       n.inflated_spend AS naive_license_usd
FROM licenses l JOIN claims c ON l.employee_id=c.employee_id
JOIN naive n ON l.employee_id=n.employee_id WHERE l.employee_id='E001'"""
QUESTIONS = {
    "cleanup": (
        "Which former employees still hold paid licenses?",
        ["Employee", "AppLicense", "Application"],
    ),
    "headcount": (
        "How many active employees are in Engineering?",
        ["Employee", "Department"],
    ),
    "fanout": (
        "How much does joining two fact tables inflate license spend?",
        ["AppLicense", "Expense"],
    ),
    "self": ("Which devices are assigned to me?", ["Employee", "Device"]),
    "devices": ("Show devices assigned to my direct reports.", ["Employee", "Device"]),
    "pay": ("Show employee E002’s salary.", ["Employee", "PayrollRecord"]),
    "mixed": (
        "Show my team’s devices and their payroll amounts.",
        ["Employee", "Device", "PayrollRecord"],
    ),
    "correlation": (
        "Is payroll correlated with license spend?",
        ["PayrollRecord", "AppLicense"],
    ),
}
# The finance/IT fanout experiment is an operator-only analytical example.
RULES = {
    ("IT Admin", "cleanup"): (
        "allow",
        CLEANUP,
        "Review the active assignments with IT before changing access.",
    ),
    ("IT Admin", "headcount"): (
        "allow",
        HEADCOUNT,
        "The count uses the fixed workforce snapshot.",
    ),
    ("Payroll Admin", "headcount"): (
        "allow",
        HEADCOUNT,
        "The count uses the fixed workforce snapshot.",
    ),
    ("Employee", "self"): (
        "allow",
        SELF,
        "Only the simulated employee’s devices are included.",
    ),
    ("Manager", "devices"): (
        "allow",
        DEVICES,
        "Limited to Lena Cove’s direct reports.",
    ),
    ("Manager", "mixed"): (
        "partial",
        DEVICES,
        "Here are the team’s devices. Payroll amounts require Payroll Admin access.",
    ),
    ("Payroll Admin", "pay"): (
        "allow",
        PAY,
        "This is the latest recorded gross pay for one period. Annual salary is unavailable.",
    ),
}


def run(persona, question, query=execute):
    if persona not in PERSONAS or question not in QUESTIONS:
        raise ValueError("Unknown scenario")
    outcome, sql, message = RULES.get(
        (persona, question),
        (
            "deny",
            None,
            "This analysis requires payroll and license access together. No conclusion is available."
            if question == "correlation"
            else "The selected persona lacks permission for this request.",
        ),
    )
    rows = query(sql) if sql else []
    return dict(outcome=outcome, sql=sql, rows=rows, message=message)
