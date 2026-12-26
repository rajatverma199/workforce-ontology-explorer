CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.departments (
  department_id STRING NOT NULL COMMENT 'Stable department identifier',
  name STRING NOT NULL COMMENT 'Department name',
  cost_center STRING NOT NULL COMMENT 'Finance allocation code',
  PRIMARY KEY (department_id)
) USING DELTA COMMENT 'An organizational unit with an accountable cost center.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.employees (
  employee_id STRING NOT NULL COMMENT 'Stable worker identifier',
  name STRING NOT NULL COMMENT 'Fictional display name',
  department_id STRING NOT NULL COMMENT 'Home department',
  manager_id STRING COMMENT 'Direct manager, also an employee',
  job_title STRING NOT NULL COMMENT 'Position title',
  employment_status STRING NOT NULL COMMENT 'Employment state at the snapshot date',
  hire_date DATE NOT NULL COMMENT 'First day of employment',
  termination_date DATE COMMENT 'Last day of employment, when applicable',
  PRIMARY KEY (employee_id),
  FOREIGN KEY (department_id) REFERENCES workspace.employee_ontology_demo.departments (department_id)
) USING DELTA COMMENT 'A worker with an employment record in the December workforce snapshot.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.devices (
  device_id STRING NOT NULL COMMENT 'Stable asset identifier',
  employee_id STRING COMMENT 'Current assignee',
  device_type STRING NOT NULL COMMENT 'Equipment category',
  status STRING NOT NULL COMMENT 'Assignment state',
  PRIMARY KEY (device_id),
  FOREIGN KEY (employee_id) REFERENCES workspace.employee_ontology_demo.employees (employee_id)
) USING DELTA COMMENT 'An inventory asset that can be assigned to one employee.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.applications (
  app_id STRING NOT NULL COMMENT 'Stable application identifier',
  name STRING NOT NULL COMMENT 'Product name',
  PRIMARY KEY (app_id)
) USING DELTA COMMENT 'A software product available through the company license catalog.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.app_licenses (
  license_id STRING NOT NULL COMMENT 'Stable license assignment identifier',
  employee_id STRING NOT NULL COMMENT 'License holder',
  app_id STRING NOT NULL COMMENT 'Licensed product',
  monthly_cost DECIMAL(12,2) NOT NULL COMMENT 'Monthly cost per assignment in USD',
  status STRING NOT NULL COMMENT 'License billing state',
  PRIMARY KEY (license_id),
  FOREIGN KEY (employee_id) REFERENCES workspace.employee_ontology_demo.employees (employee_id),
  FOREIGN KEY (app_id) REFERENCES workspace.employee_ontology_demo.applications (app_id)
) USING DELTA COMMENT 'One employee assignment of a priced software license.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.payroll (
  payroll_id STRING NOT NULL COMMENT 'Stable pay record identifier',
  employee_id STRING NOT NULL COMMENT 'Pay recipient',
  pay_period DATE NOT NULL COMMENT 'Pay period end date',
  gross_pay DECIMAL(12,2) NOT NULL COMMENT 'Gross earnings for this pay period',
  currency STRING NOT NULL COMMENT 'ISO currency code',
  PRIMARY KEY (payroll_id),
  FOREIGN KEY (employee_id) REFERENCES workspace.employee_ontology_demo.employees (employee_id)
) USING DELTA COMMENT 'A single employee pay-period record with restricted gross pay.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.expenses (
  expense_id STRING NOT NULL COMMENT 'Stable expense identifier',
  employee_id STRING NOT NULL COMMENT 'Submitting employee',
  amount DECIMAL(12,2) NOT NULL COMMENT 'Claim amount',
  currency STRING NOT NULL COMMENT 'ISO currency code',
  expense_date DATE NOT NULL COMMENT 'Date incurred',
  status STRING NOT NULL COMMENT 'Approval state',
  PRIMARY KEY (expense_id),
  FOREIGN KEY (employee_id) REFERENCES workspace.employee_ontology_demo.employees (employee_id)
) USING DELTA COMMENT 'A reimbursement claim submitted by an employee.';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.ontology_object_types (
  object_type_id STRING NOT NULL COMMENT 'Object type id',
  name STRING NOT NULL COMMENT 'Name',
  description STRING NOT NULL COMMENT 'Description',
  domain STRING NOT NULL COMMENT 'Domain',
  source_table STRING NOT NULL COMMENT 'Source table',
  primary_key STRING NOT NULL COMMENT 'Primary key',
  owner STRING NOT NULL COMMENT 'Owner',
  status STRING NOT NULL COMMENT 'Status',
  version INT NOT NULL COMMENT 'Version',
  PRIMARY KEY (object_type_id)
) USING DELTA COMMENT 'Ontology object types';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.ontology_properties (
  object_type_id STRING NOT NULL COMMENT 'Object type id',
  property_name STRING NOT NULL COMMENT 'Property name',
  data_type STRING NOT NULL COMMENT 'Data type',
  description STRING NOT NULL COMMENT 'Description',
  source_column STRING NOT NULL COMMENT 'Source column',
  nullable BOOLEAN NOT NULL COMMENT 'Nullable',
  sensitivity STRING NOT NULL COMMENT 'Sensitivity',
  synonyms STRING NOT NULL COMMENT 'Synonyms',
  PRIMARY KEY (object_type_id, property_name)
) USING DELTA COMMENT 'Ontology properties';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.ontology_relationship_types (
  relationship_id STRING NOT NULL COMMENT 'Relationship id',
  source_type STRING NOT NULL COMMENT 'Source type',
  predicate STRING NOT NULL COMMENT 'Predicate',
  target_type STRING NOT NULL COMMENT 'Target type',
  cardinality STRING NOT NULL COMMENT 'Cardinality',
  source_key STRING NOT NULL COMMENT 'Source key',
  target_key STRING NOT NULL COMMENT 'Target key',
  description STRING NOT NULL COMMENT 'Description',
  inverse_predicate STRING NOT NULL COMMENT 'Inverse predicate',
  PRIMARY KEY (relationship_id)
) USING DELTA COMMENT 'Ontology relationship types';

CREATE TABLE IF NOT EXISTS workspace.employee_ontology_demo.ontology_action_types (
  action_id STRING NOT NULL COMMENT 'Action id',
  object_type_id STRING NOT NULL COMMENT 'Object type id',
  name STRING NOT NULL COMMENT 'Name',
  description STRING NOT NULL COMMENT 'Description',
  input_schema_json STRING NOT NULL COMMENT 'Input schema json',
  required_permission STRING NOT NULL COMMENT 'Required permission',
  execution_mode STRING NOT NULL COMMENT 'Execution mode',
  PRIMARY KEY (action_id)
) USING DELTA COMMENT 'Ontology action types';
