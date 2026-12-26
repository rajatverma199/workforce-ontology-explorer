CREATE OR REPLACE VIEW workspace.employee_ontology_demo.fact_workforce AS
SELECT e.employee_id, e.employment_status, d.name AS department FROM employees e JOIN departments d ON e.department_id = d.department_id;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.metric_workforce WITH METRICS
LANGUAGE YAML AS $$
version: 1.1
source: workspace.employee_ontology_demo.fact_workforce
dimensions:
  - name: department
    expr: department
  - name: employment_status
    expr: employment_status
measures:
  - name: active_headcount
    expr: COUNT(DISTINCT CASE WHEN employment_status = 'Active' THEN employee_id END)
    synonyms: [headcount, workforce size]
$$;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.fact_licenses AS
SELECT l.license_id, e.employee_id, e.name AS employee, e.employment_status,
       d.name AS department, a.name AS application, l.status, l.monthly_cost
FROM app_licenses l JOIN employees e ON e.employee_id = l.employee_id
JOIN departments d ON d.department_id = e.department_id
JOIN applications a ON a.app_id = l.app_id;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.metric_licenses WITH METRICS
LANGUAGE YAML AS $$
version: 1.1
source: workspace.employee_ontology_demo.fact_licenses
dimensions:
  - name: department
    expr: department
  - name: employment_status
    expr: employment_status
  - name: employee_id
    expr: employee_id
  - name: employee
    expr: employee
  - name: application
    expr: application
  - name: status
    expr: status
measures:
  - name: monthly_spend_usd
    expr: SUM(CASE WHEN status = 'Active' THEN monthly_cost ELSE 0 END)
    synonyms: [software spend, license cost]
$$;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.fact_expenses AS
SELECT x.expense_id, x.amount, x.status, d.name AS department FROM expenses x JOIN employees e ON e.employee_id=x.employee_id JOIN departments d ON d.department_id=e.department_id;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.metric_expenses WITH METRICS
LANGUAGE YAML AS $$
version: 1.1
source: workspace.employee_ontology_demo.fact_expenses
dimensions:
  - name: department
    expr: department
  - name: status
    expr: status
measures:
  - name: expense_usd
    expr: SUM(amount)
    synonyms: [expense spend, claim value]
$$;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.fact_payroll AS
SELECT p.payroll_id, p.employee_id, p.pay_period, p.gross_pay, d.name AS department FROM payroll p JOIN employees e ON e.employee_id=p.employee_id JOIN departments d ON d.department_id=e.department_id;

CREATE OR REPLACE VIEW workspace.employee_ontology_demo.metric_payroll WITH METRICS
LANGUAGE YAML AS $$
version: 1.1
source: workspace.employee_ontology_demo.fact_payroll
dimensions:
  - name: department
    expr: department
  - name: employee_id
    expr: employee_id
  - name: pay_period
    expr: pay_period
measures:
  - name: gross_pay_usd
    expr: SUM(gross_pay)
    synonyms: [gross earnings, period pay]
$$;
