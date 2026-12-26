WITH RECURSIVE reporting(id,manager_id,path,cycle) AS (
 SELECT employee_id,manager_id,array(employee_id),false FROM employees
 UNION ALL
 SELECT r.id,e.manager_id,concat(r.path,array(e.employee_id)),array_contains(r.path,e.employee_id)
 FROM reporting r JOIN employees e ON e.employee_id=r.manager_id WHERE NOT r.cycle
)
SELECT 'departments: unique department_id' AS check_name, COUNT(*) AS violations FROM (SELECT department_id FROM departments GROUP BY department_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'employees: unique employee_id' AS check_name, COUNT(*) AS violations FROM (SELECT employee_id FROM employees GROUP BY employee_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'employees: valid department_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.department_id FROM employees s LEFT JOIN departments t ON t.department_id=s.department_id WHERE s.department_id IS NOT NULL AND t.department_id IS NULL) issues
UNION ALL
SELECT 'employees: valid manager_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.manager_id FROM employees s LEFT JOIN employees t ON t.employee_id=s.manager_id WHERE s.manager_id IS NOT NULL AND t.employee_id IS NULL) issues
UNION ALL
SELECT 'devices: unique device_id' AS check_name, COUNT(*) AS violations FROM (SELECT device_id FROM devices GROUP BY device_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'devices: valid employee_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.employee_id FROM devices s LEFT JOIN employees t ON t.employee_id=s.employee_id WHERE s.employee_id IS NOT NULL AND t.employee_id IS NULL) issues
UNION ALL
SELECT 'applications: unique app_id' AS check_name, COUNT(*) AS violations FROM (SELECT app_id FROM applications GROUP BY app_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'app_licenses: unique license_id' AS check_name, COUNT(*) AS violations FROM (SELECT license_id FROM app_licenses GROUP BY license_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'app_licenses: valid employee_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.employee_id FROM app_licenses s LEFT JOIN employees t ON t.employee_id=s.employee_id WHERE s.employee_id IS NOT NULL AND t.employee_id IS NULL) issues
UNION ALL
SELECT 'app_licenses: valid app_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.app_id FROM app_licenses s LEFT JOIN applications t ON t.app_id=s.app_id WHERE s.app_id IS NOT NULL AND t.app_id IS NULL) issues
UNION ALL
SELECT 'payroll: unique payroll_id' AS check_name, COUNT(*) AS violations FROM (SELECT payroll_id FROM payroll GROUP BY payroll_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'payroll: valid employee_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.employee_id FROM payroll s LEFT JOIN employees t ON t.employee_id=s.employee_id WHERE s.employee_id IS NOT NULL AND t.employee_id IS NULL) issues
UNION ALL
SELECT 'expenses: unique expense_id' AS check_name, COUNT(*) AS violations FROM (SELECT expense_id FROM expenses GROUP BY expense_id HAVING COUNT(*)<>1) issues
UNION ALL
SELECT 'expenses: valid employee_id' AS check_name, COUNT(*) AS violations FROM (SELECT s.employee_id FROM expenses s LEFT JOIN employees t ON t.employee_id=s.employee_id WHERE s.employee_id IS NOT NULL AND t.employee_id IS NULL) issues
UNION ALL
SELECT 'employment dates and states' AS check_name, COUNT(*) AS violations FROM (SELECT employee_id FROM employees WHERE employment_status NOT IN ('Active','Terminated')
 OR (employment_status='Active' AND termination_date IS NOT NULL)
 OR (employment_status='Terminated' AND termination_date IS NULL)
 OR termination_date<hire_date OR termination_date>DATE '2026-12-01' OR hire_date>DATE '2026-12-01') issues
UNION ALL
SELECT 'assignment state' AS check_name, COUNT(*) AS violations FROM (SELECT device_id FROM devices WHERE status NOT IN ('Assigned','In stock') OR (status='Assigned')<>(employee_id IS NOT NULL)) issues
UNION ALL
SELECT 'payroll grain' AS check_name, COUNT(*) AS violations FROM (SELECT employee_id,pay_period FROM payroll GROUP BY employee_id,pay_period HAVING COUNT(*)>1) issues
UNION ALL
SELECT 'valid license costs' AS check_name, COUNT(*) AS violations FROM (SELECT license_id FROM app_licenses WHERE monthly_cost<0 OR status NOT IN ('Active','Revoked')) issues
UNION ALL
SELECT 'expense dates and currency' AS check_name, COUNT(*) AS violations FROM (SELECT expense_id FROM expenses WHERE currency<>'USD' OR amount<0 OR expense_date>DATE '2026-12-01' OR status NOT IN ('Approved','Pending')) issues
UNION ALL
SELECT 'payroll dates and currency' AS check_name, COUNT(*) AS violations FROM (SELECT payroll_id FROM payroll WHERE currency<>'USD' OR gross_pay<0 OR pay_period>DATE '2026-12-01') issues
UNION ALL
SELECT 'acyclic reporting lines' AS check_name, COUNT(*) AS violations FROM (SELECT id FROM reporting WHERE cycle) issues;
