"""Add the informational self-reference once the employee table exists."""

from run_sql import execute
from store import PREFIX

known = execute("""SELECT constraint_name FROM information_schema.table_constraints
WHERE table_catalog='workspace' AND table_schema='employee_ontology_demo' AND table_name='employees'""")
if "employees_manager_fk" not in {row["constraint_name"] for row in known}:
    execute(f"""ALTER TABLE {PREFIX}employees ADD CONSTRAINT employees_manager_fk
    FOREIGN KEY (manager_id) REFERENCES {PREFIX}employees(employee_id)""")
