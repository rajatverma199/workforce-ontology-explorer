MERGE INTO workspace.employee_ontology_demo.departments AS d
USING (SELECT * FROM VALUES
    ('D01', 'Engineering', 'CC-100'),
    ('D02', 'People', 'CC-200'),
    ('D03', 'Finance', 'CC-300')
  AS seed (department_id, name, cost_center)) AS s
ON d.department_id = s.department_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.employees AS d
USING (SELECT * FROM VALUES
    ('E001', 'Mira Vale', 'D01', 'E003', 'Engineer', 'Active', DATE '2024-01-01', NULL),
    ('E002', 'Theo Reed', 'D01', 'E003', 'Product engineer', 'Active', DATE '2024-02-01', NULL),
    ('E003', 'Ari Moss', 'D01', NULL, 'Engineering lead', 'Active', DATE '2024-03-01', NULL),
    ('E004', 'Nia Wren', 'D01', 'E003', 'Systems engineer', 'Active', DATE '2024-04-01', NULL),
    ('E005', 'Sol Finch', 'D01', 'E003', 'Designer', 'Active', DATE '2024-05-01', NULL),
    ('E006', 'Lena Cove', 'D02', 'E003', 'People lead', 'Active', DATE '2024-06-01', NULL),
    ('E007', 'Idris Lake', 'D02', 'E006', 'Recruiter', 'Active', DATE '2024-07-01', NULL),
    ('E008', 'Uma Ash', 'D02', 'E006', 'People partner', 'Active', DATE '2024-08-01', NULL),
    ('E009', 'Remy Birch', 'D03', 'E003', 'Finance lead', 'Active', DATE '2024-09-01', NULL),
    ('E010', 'Tess Elm', 'D03', 'E009', 'Analyst', 'Active', DATE '2024-10-01', NULL),
    ('E011', 'Jules Fern', 'D01', 'E003', 'Engineer', 'Terminated', DATE '2024-11-01', DATE '2026-11-15'),
    ('E012', 'Kai Dale', 'D03', 'E009', 'Accountant', 'Terminated', DATE '2024-12-01', DATE '2026-11-15')
  AS seed (employee_id, name, department_id, manager_id, job_title, employment_status, hire_date, termination_date)) AS s
ON d.employee_id = s.employee_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.devices AS d
USING (SELECT * FROM VALUES
    ('DEV01', 'E001', 'Laptop', 'Assigned'),
    ('DEV02', 'E002', 'Laptop', 'Assigned'),
    ('DEV03', 'E003', 'Workstation', 'Assigned'),
    ('DEV04', 'E004', 'Laptop', 'Assigned'),
    ('DEV05', 'E005', 'Laptop', 'Assigned'),
    ('DEV06', 'E006', 'Workstation', 'Assigned'),
    ('DEV07', 'E007', 'Laptop', 'Assigned'),
    ('DEV08', 'E008', 'Laptop', 'Assigned'),
    ('DEV09', 'E009', 'Workstation', 'Assigned'),
    ('DEV10', 'E010', 'Laptop', 'Assigned'),
    ('DEV11', NULL, 'Laptop', 'In stock')
  AS seed (device_id, employee_id, device_type, status)) AS s
ON d.device_id = s.device_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.applications AS d
USING (SELECT * FROM VALUES
    ('A01', 'Canvas Studio'),
    ('A02', 'Relay Mail'),
    ('A03', 'Kepler Cloud')
  AS seed (app_id, name)) AS s
ON d.app_id = s.app_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.app_licenses AS d
USING (SELECT * FROM VALUES
    ('L01', 'E001', 'A02', 12, 'Active'),
    ('L02', 'E002', 'A02', 12, 'Active'),
    ('L03', 'E003', 'A02', 12, 'Active'),
    ('L04', 'E004', 'A02', 12, 'Active'),
    ('L05', 'E005', 'A02', 12, 'Active'),
    ('L06', 'E006', 'A02', 12, 'Active'),
    ('L07', 'E007', 'A02', 12, 'Active'),
    ('L08', 'E008', 'A02', 12, 'Active'),
    ('L09', 'E009', 'A02', 12, 'Active'),
    ('L10', 'E010', 'A02', 12, 'Active'),
    ('L11', 'E011', 'A02', 12, 'Active'),
    ('L12', 'E012', 'A02', 12, 'Revoked'),
    ('L13', 'E011', 'A03', 48, 'Active'),
    ('L14', 'E001', 'A01', 30, 'Active'),
    ('L15', 'E002', 'A03', 48, 'Active')
  AS seed (license_id, employee_id, app_id, monthly_cost, status)) AS s
ON d.license_id = s.license_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.payroll AS d
USING (SELECT * FROM VALUES
    ('P0110', 'E001', DATE '2026-10-31', 4100, 'USD'),
    ('P0111', 'E001', DATE '2026-11-30', 4100, 'USD'),
    ('P0210', 'E002', DATE '2026-10-31', 4200, 'USD'),
    ('P0211', 'E002', DATE '2026-11-30', 4200, 'USD'),
    ('P0310', 'E003', DATE '2026-10-31', 4300, 'USD'),
    ('P0311', 'E003', DATE '2026-11-30', 4300, 'USD'),
    ('P0410', 'E004', DATE '2026-10-31', 4400, 'USD'),
    ('P0411', 'E004', DATE '2026-11-30', 4400, 'USD'),
    ('P0510', 'E005', DATE '2026-10-31', 4500, 'USD'),
    ('P0511', 'E005', DATE '2026-11-30', 4500, 'USD'),
    ('P0610', 'E006', DATE '2026-10-31', 4600, 'USD'),
    ('P0611', 'E006', DATE '2026-11-30', 4600, 'USD'),
    ('P0710', 'E007', DATE '2026-10-31', 4700, 'USD'),
    ('P0711', 'E007', DATE '2026-11-30', 4700, 'USD'),
    ('P0810', 'E008', DATE '2026-10-31', 4800, 'USD'),
    ('P0811', 'E008', DATE '2026-11-30', 4800, 'USD'),
    ('P0910', 'E009', DATE '2026-10-31', 4900, 'USD'),
    ('P0911', 'E009', DATE '2026-11-30', 4900, 'USD'),
    ('P1010', 'E010', DATE '2026-10-31', 5000, 'USD'),
    ('P1011', 'E010', DATE '2026-11-30', 5000, 'USD'),
    ('P1110', 'E011', DATE '2026-10-31', 5100, 'USD'),
    ('P1210', 'E012', DATE '2026-10-31', 5200, 'USD')
  AS seed (payroll_id, employee_id, pay_period, gross_pay, currency)) AS s
ON d.payroll_id = s.payroll_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.expenses AS d
USING (SELECT * FROM VALUES
    ('X01', 'E001', 45, 'USD', DATE '2026-11-01', 'Approved'),
    ('X02', 'E001', 75, 'USD', DATE '2026-11-02', 'Approved'),
    ('X03', 'E002', 95, 'USD', DATE '2026-11-03', 'Approved'),
    ('X04', 'E002', 25, 'USD', DATE '2026-11-04', 'Approved'),
    ('X05', 'E006', 80, 'USD', DATE '2026-11-05', 'Approved'),
    ('X06', 'E009', 110, 'USD', DATE '2026-11-06', 'Pending'),
    ('X07', 'E011', 40, 'USD', DATE '2026-11-07', 'Approved')
  AS seed (expense_id, employee_id, amount, currency, expense_date, status)) AS s
ON d.expense_id = s.expense_id
WHEN NOT MATCHED THEN INSERT *;
