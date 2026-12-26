MERGE INTO workspace.employee_ontology_demo.ontology_object_types AS d
USING (SELECT * FROM VALUES
    ('Department', 'Department', 'An organizational unit with an accountable cost center.', 'HR', 'workspace.employee_ontology_demo.departments', 'department_id', 'HR Operations', 'Published', 1),
    ('Employee', 'Employee', 'A worker with an employment record in the December workforce snapshot.', 'HR', 'workspace.employee_ontology_demo.employees', 'employee_id', 'HR Operations', 'Published', 1),
    ('Device', 'Device', 'An inventory asset that can be assigned to one employee.', 'IT', 'workspace.employee_ontology_demo.devices', 'device_id', 'IT Operations', 'Published', 1),
    ('Application', 'Application', 'A software product available through the company license catalog.', 'IT', 'workspace.employee_ontology_demo.applications', 'app_id', 'IT Operations', 'Published', 1),
    ('AppLicense', 'AppLicense', 'One employee assignment of a priced software license.', 'IT', 'workspace.employee_ontology_demo.app_licenses', 'license_id', 'IT Operations', 'Published', 1),
    ('PayrollRecord', 'PayrollRecord', 'A single employee pay-period record with restricted gross pay.', 'Finance', 'workspace.employee_ontology_demo.payroll', 'payroll_id', 'Finance Operations', 'Published', 1)
  AS seed (object_type_id, name, description, domain, source_table, primary_key, owner, status, version)) AS s
ON d.object_type_id = s.object_type_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.ontology_properties AS d
USING (SELECT * FROM VALUES
    ('Department', 'department_id', 'STRING', 'Stable department identifier', 'department_id', false, 'internal', '[]'),
    ('Department', 'name', 'STRING', 'Department name', 'name', false, 'internal', '["display name"]'),
    ('Department', 'cost_center', 'STRING', 'Finance allocation code', 'cost_center', false, 'internal', '[]'),
    ('Employee', 'employee_id', 'STRING', 'Stable worker identifier', 'employee_id', false, 'internal', '[]'),
    ('Employee', 'name', 'STRING', 'Fictional display name', 'name', false, 'internal', '["display name"]'),
    ('Employee', 'department_id', 'STRING', 'Home department', 'department_id', false, 'internal', '[]'),
    ('Employee', 'manager_id', 'STRING', 'Direct manager, also an employee', 'manager_id', true, 'internal', '["people manager"]'),
    ('Employee', 'job_title', 'STRING', 'Position title', 'job_title', false, 'internal', '[]'),
    ('Employee', 'employment_status', 'STRING', 'Employment state at the snapshot date', 'employment_status', false, 'internal', '["worker status"]'),
    ('Employee', 'hire_date', 'DATE', 'First day of employment', 'hire_date', false, 'internal', '[]'),
    ('Employee', 'termination_date', 'DATE', 'Last day of employment, when applicable', 'termination_date', true, 'internal', '[]'),
    ('Device', 'device_id', 'STRING', 'Stable asset identifier', 'device_id', false, 'internal', '[]'),
    ('Device', 'employee_id', 'STRING', 'Current assignee', 'employee_id', true, 'internal', '[]'),
    ('Device', 'device_type', 'STRING', 'Equipment category', 'device_type', false, 'internal', '[]'),
    ('Device', 'status', 'STRING', 'Assignment state', 'status', false, 'internal', '[]'),
    ('Application', 'app_id', 'STRING', 'Stable application identifier', 'app_id', false, 'internal', '[]'),
    ('Application', 'name', 'STRING', 'Product name', 'name', false, 'internal', '["display name"]'),
    ('AppLicense', 'license_id', 'STRING', 'Stable license assignment identifier', 'license_id', false, 'internal', '[]'),
    ('AppLicense', 'employee_id', 'STRING', 'License holder', 'employee_id', false, 'internal', '[]'),
    ('AppLicense', 'app_id', 'STRING', 'Licensed product', 'app_id', false, 'internal', '[]'),
    ('AppLicense', 'monthly_cost', 'DECIMAL(12,2)', 'Monthly cost per assignment in USD', 'monthly_cost', false, 'internal', '["software spend", "license cost"]'),
    ('AppLicense', 'status', 'STRING', 'License billing state', 'status', false, 'internal', '[]'),
    ('PayrollRecord', 'payroll_id', 'STRING', 'Stable pay record identifier', 'payroll_id', false, 'internal', '[]'),
    ('PayrollRecord', 'employee_id', 'STRING', 'Pay recipient', 'employee_id', false, 'internal', '[]'),
    ('PayrollRecord', 'pay_period', 'DATE', 'Pay period end date', 'pay_period', false, 'internal', '[]'),
    ('PayrollRecord', 'gross_pay', 'DECIMAL(12,2)', 'Gross earnings for this pay period', 'gross_pay', false, 'restricted', '["earnings", "period pay"]'),
    ('PayrollRecord', 'currency', 'STRING', 'ISO currency code', 'currency', false, 'internal', '[]')
  AS seed (object_type_id, property_name, data_type, description, source_column, nullable, sensitivity, synonyms)) AS s
ON d.object_type_id = s.object_type_id AND d.property_name = s.property_name
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.ontology_relationship_types AS d
USING (SELECT * FROM VALUES
    ('belongs_to', 'Employee', 'BELONGS_TO', 'Department', 'many-to-one', 'department_id', 'department_id', 'Identifies the home department.', 'HAS_MEMBER'),
    ('reports_to', 'Employee', 'REPORTS_TO', 'Employee', 'many-to-zero-or-one', 'manager_id', 'employee_id', 'Points to the direct manager.', 'MANAGES'),
    ('assigned_device', 'Employee', 'ASSIGNED_DEVICE', 'Device', 'one-to-many', 'employee_id', 'employee_id', 'Links a worker to assigned hardware.', 'ASSIGNED_TO'),
    ('holds_license', 'Employee', 'HOLDS_LICENSE', 'AppLicense', 'one-to-many', 'employee_id', 'employee_id', 'Links a worker to a software assignment.', 'HELD_BY'),
    ('license_for', 'AppLicense', 'LICENSE_FOR', 'Application', 'many-to-one', 'app_id', 'app_id', 'Resolves the licensed software product.', 'HAS_LICENSE'),
    ('receives_payroll', 'Employee', 'RECEIVES_PAYROLL', 'PayrollRecord', 'one-to-many', 'employee_id', 'employee_id', 'Links a worker to a pay period.', 'PAID_TO')
  AS seed (relationship_id, source_type, predicate, target_type, cardinality, source_key, target_key, description, inverse_predicate)) AS s
ON d.relationship_id = s.relationship_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.ontology_action_types AS d
USING (SELECT * FROM VALUES
    ('review_license', 'AppLicense', 'Review license', 'Illustrative offboarding review for a software assignment.', '{"type": "object", "required": ["license_id"], "properties": {"license_id": {"type": "string"}}}', 'license.review', 'descriptor_only')
  AS seed (action_id, object_type_id, name, description, input_schema_json, required_permission, execution_mode)) AS s
ON d.action_id = s.action_id
WHEN NOT MATCHED THEN INSERT *;
