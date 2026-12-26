MERGE INTO workspace.employee_ontology_demo.ontology_object_types AS d
USING (SELECT * FROM VALUES
    ('Expense', 'Expense', 'A reimbursement claim submitted by an employee.', 'Finance', 'workspace.employee_ontology_demo.expenses', 'expense_id', 'Finance Operations', 'Published', 1)
  AS seed (object_type_id, name, description, domain, source_table, primary_key, owner, status, version)) AS s
ON d.object_type_id = s.object_type_id
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.ontology_properties AS d
USING (SELECT * FROM VALUES
    ('Expense', 'expense_id', 'STRING', 'Stable expense identifier', 'expense_id', false, 'internal', '[]'),
    ('Expense', 'employee_id', 'STRING', 'Submitting employee', 'employee_id', false, 'internal', '[]'),
    ('Expense', 'amount', 'DECIMAL(12,2)', 'Claim amount', 'amount', false, 'internal', '["claim value"]'),
    ('Expense', 'currency', 'STRING', 'ISO currency code', 'currency', false, 'internal', '[]'),
    ('Expense', 'expense_date', 'DATE', 'Date incurred', 'expense_date', false, 'internal', '[]'),
    ('Expense', 'status', 'STRING', 'Approval state', 'status', false, 'internal', '[]')
  AS seed (object_type_id, property_name, data_type, description, source_column, nullable, sensitivity, synonyms)) AS s
ON d.object_type_id = s.object_type_id AND d.property_name = s.property_name
WHEN NOT MATCHED THEN INSERT *;

MERGE INTO workspace.employee_ontology_demo.ontology_relationship_types AS d
USING (SELECT * FROM VALUES
    ('submits_expense', 'Employee', 'SUBMITS_EXPENSE', 'Expense', 'one-to-many', 'employee_id', 'employee_id', 'Links a worker to a claim.', 'SUBMITTED_BY')
  AS seed (relationship_id, source_type, predicate, target_type, cardinality, source_key, target_key, description, inverse_predicate)) AS s
ON d.relationship_id = s.relationship_id
WHEN NOT MATCHED THEN INSERT *;
