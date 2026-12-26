CREATE VIEW IF NOT EXISTS workspace.employee_ontology_demo.training_completions AS
SELECT 'TC01' AS completion_id, 'E001' AS employee_id, 'Data stewardship' AS course, 2 AS hours
UNION ALL SELECT 'TC02', 'E001', 'Incident review', 3
UNION ALL SELECT 'TC03', 'E007', 'Data stewardship', 2
UNION ALL SELECT 'TC04', 'E009', 'Financial controls', 4;
