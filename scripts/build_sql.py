"""Render reproducible, insert-only Delta setup from the fictional fixture."""

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "sql"
P = "workspace.employee_ontology_demo."
# name, table, domain, description, fields: name/type/meaning
objects = [
    (
        "Department",
        "departments",
        "HR",
        "An organizational unit with an accountable cost center.",
        [
            ("department_id", "STRING", "Stable department identifier"),
            ("name", "STRING", "Department name"),
            ("cost_center", "STRING", "Finance allocation code"),
        ],
    ),
    (
        "Employee",
        "employees",
        "HR",
        "A worker with an employment record in the December workforce snapshot.",
        [
            ("employee_id", "STRING", "Stable worker identifier"),
            ("name", "STRING", "Fictional display name"),
            ("department_id", "STRING", "Home department"),
            ("manager_id", "STRING", "Direct manager, also an employee"),
            ("job_title", "STRING", "Position title"),
            ("employment_status", "STRING", "Employment state at the snapshot date"),
            ("hire_date", "DATE", "First day of employment"),
            ("termination_date", "DATE", "Last day of employment, when applicable"),
        ],
    ),
    (
        "Device",
        "devices",
        "IT",
        "An inventory asset that can be assigned to one employee.",
        [
            ("device_id", "STRING", "Stable asset identifier"),
            ("employee_id", "STRING", "Current assignee"),
            ("device_type", "STRING", "Equipment category"),
            ("status", "STRING", "Assignment state"),
        ],
    ),
    (
        "Application",
        "applications",
        "IT",
        "A software product available through the company license catalog.",
        [
            ("app_id", "STRING", "Stable application identifier"),
            ("name", "STRING", "Product name"),
        ],
    ),
    (
        "AppLicense",
        "app_licenses",
        "IT",
        "One employee assignment of a priced software license.",
        [
            ("license_id", "STRING", "Stable license assignment identifier"),
            ("employee_id", "STRING", "License holder"),
            ("app_id", "STRING", "Licensed product"),
            ("monthly_cost", "DECIMAL(12,2)", "Monthly cost per assignment in USD"),
            ("status", "STRING", "License billing state"),
        ],
    ),
    (
        "PayrollRecord",
        "payroll",
        "Finance",
        "A single employee pay-period record with restricted gross pay.",
        [
            ("payroll_id", "STRING", "Stable pay record identifier"),
            ("employee_id", "STRING", "Pay recipient"),
            ("pay_period", "DATE", "Pay period end date"),
            ("gross_pay", "DECIMAL(12,2)", "Gross earnings for this pay period"),
            ("currency", "STRING", "ISO currency code"),
        ],
    ),
    (
        "Expense",
        "expenses",
        "Finance",
        "A reimbursement claim submitted by an employee.",
        [
            ("expense_id", "STRING", "Stable expense identifier"),
            ("employee_id", "STRING", "Submitting employee"),
            ("amount", "DECIMAL(12,2)", "Claim amount"),
            ("currency", "STRING", "ISO currency code"),
            ("expense_date", "DATE", "Date incurred"),
            ("status", "STRING", "Approval state"),
        ],
    ),
]
relationships = [
    (
        "Employee",
        "BELONGS_TO",
        "Department",
        "many-to-one",
        "department_id",
        "department_id",
        "Identifies the home department.",
        "HAS_MEMBER",
    ),
    (
        "Employee",
        "REPORTS_TO",
        "Employee",
        "many-to-zero-or-one",
        "manager_id",
        "employee_id",
        "Points to the direct manager.",
        "MANAGES",
    ),
    (
        "Employee",
        "ASSIGNED_DEVICE",
        "Device",
        "one-to-many",
        "employee_id",
        "employee_id",
        "Links a worker to assigned hardware.",
        "ASSIGNED_TO",
    ),
    (
        "Employee",
        "HOLDS_LICENSE",
        "AppLicense",
        "one-to-many",
        "employee_id",
        "employee_id",
        "Links a worker to a software assignment.",
        "HELD_BY",
    ),
    (
        "AppLicense",
        "LICENSE_FOR",
        "Application",
        "many-to-one",
        "app_id",
        "app_id",
        "Resolves the licensed software product.",
        "HAS_LICENSE",
    ),
    (
        "Employee",
        "RECEIVES_PAYROLL",
        "PayrollRecord",
        "one-to-many",
        "employee_id",
        "employee_id",
        "Links a worker to a pay period.",
        "PAID_TO",
    ),
    (
        "Employee",
        "SUBMITS_EXPENSE",
        "Expense",
        "one-to-many",
        "employee_id",
        "employee_id",
        "Links a worker to a claim.",
        "SUBMITTED_BY",
    ),
]
meta = {
    "ontology_object_types": "object_type_id name description domain source_table primary_key owner status version",
    "ontology_properties": "object_type_id property_name data_type description source_column nullable sensitivity synonyms",
    "ontology_relationship_types": "relationship_id source_type predicate target_type cardinality source_key target_key description inverse_predicate",
    "ontology_action_types": "action_id object_type_id name description input_schema_json required_permission execution_mode",
}
nullable = {
    ("Employee", "manager_id"),
    ("Employee", "termination_date"),
    ("Device", "employee_id"),
}
synonyms = {
    "monthly_cost": ["software spend", "license cost"],
    "gross_pay": ["earnings", "period pay"],
    "employment_status": ["worker status"],
    "name": ["display name"],
    "manager_id": ["people manager"],
    "amount": ["claim value"],
}
roles = [
    "Engineer",
    "Product engineer",
    "Engineering lead",
    "Systems engineer",
    "Designer",
    "People lead",
    "Recruiter",
    "People partner",
    "Finance lead",
    "Analyst",
    "Engineer",
    "Accountant",
]
names = [
    "Mira Vale",
    "Theo Reed",
    "Ari Moss",
    "Nia Wren",
    "Sol Finch",
    "Lena Cove",
    "Idris Lake",
    "Uma Ash",
    "Remy Birch",
    "Tess Elm",
    "Jules Fern",
    "Kai Dale",
]
departments = [
    "D01",
    "D01",
    "D01",
    "D01",
    "D01",
    "D02",
    "D02",
    "D02",
    "D03",
    "D03",
    "D01",
    "D03",
]
managers = [
    "E003",
    "E003",
    None,
    "E003",
    "E003",
    "E003",
    "E006",
    "E006",
    "E003",
    "E009",
    "E003",
    "E009",
]


def eid(i):
    return f"E{i:03}"


business = {
    "departments": [
        ("D01", "Engineering", "CC-100"),
        ("D02", "People", "CC-200"),
        ("D03", "Finance", "CC-300"),
    ],
    "employees": [
        (
            eid(i),
            n,
            departments[i - 1],
            managers[i - 1],
            roles[i - 1],
            "Terminated" if i in (11, 12) else "Active",
            f"2024-{i:02}-01",
            "2026-11-15" if i in (11, 12) else None,
        )
        for i, n in enumerate(names, 1)
    ],
    "devices": [
        (
            f"DEV{i:02}",
            eid(i) if i <= 10 else None,
            "Laptop" if i % 3 else "Workstation",
            "Assigned" if i <= 10 else "In stock",
        )
        for i in range(1, 12)
    ],
    "applications": [
        ("A01", "Canvas Studio"),
        ("A02", "Relay Mail"),
        ("A03", "Kepler Cloud"),
    ],
    "app_licenses": [
        (f"L{i:02}", eid(i), "A02", 12, "Revoked" if i == 12 else "Active")
        for i in range(1, 13)
    ]
    + [
        ("L13", "E011", "A03", 48, "Active"),
        ("L14", "E001", "A01", 30, "Active"),
        ("L15", "E002", "A03", 48, "Active"),
    ],
    "payroll": [
        (
            f"P{i:02}{m}",
            eid(i),
            f"2026-{m}-{'31' if m == 10 else '30'}",
            4000 + i * 100,
            "USD",
        )
        for i in range(1, 13)
        for m in (10, 11)
        if m == 10 or i <= 10
    ],
    "expenses": [
        (
            f"X{i:02}",
            e,
            amt,
            "USD",
            f"2026-11-{i:02}",
            "Approved" if i != 6 else "Pending",
        )
        for i, (e, amt) in enumerate(
            [
                ("E001", 45),
                ("E001", 75),
                ("E002", 95),
                ("E002", 25),
                ("E006", 80),
                ("E009", 110),
                ("E011", 40),
            ],
            1,
        )
    ],
}


def quote(s):
    return "'" + s.replace("'", "''") + "'"


def lit(v, typ):
    if v is None:
        return "NULL"
    if typ == "BOOLEAN":
        return str(v).lower()
    if typ == "DATE":
        return "DATE " + quote(v)
    return quote(v) if isinstance(v, str) else str(v)


def merge(table, fields, keys, rows):
    cols = [f[0] for f in fields]
    vals = ",\n    ".join(
        "(" + ", ".join(lit(v, f[1]) for v, f in zip(row, fields, strict=True)) + ")"
        for row in rows
    )
    return (
        f"MERGE INTO {P}{table} AS d\nUSING (SELECT * FROM VALUES\n    {vals}\n  AS seed ({', '.join(cols)})) AS s\nON "
        + " AND ".join(f"d.{k} = s.{k}" for k in keys)
        + "\nWHEN NOT MATCHED THEN INSERT *;"
    )


def write(name, statements):
    (OUT / name).write_text("\n\n".join(statements) + "\n")


def metadata_rows(table):
    rows = []
    for obj, tbl, domain, desc, props in objects:
        if table == "ontology_object_types":
            rows.append(
                (
                    obj,
                    (
                        obj,
                        obj,
                        desc,
                        domain,
                        P + tbl,
                        props[0][0],
                        domain + " Operations",
                        "Published",
                        1,
                    ),
                )
            )
        if table == "ontology_properties":
            rows.extend(
                (
                    obj,
                    (
                        obj,
                        n,
                        t,
                        d,
                        n,
                        (obj, n) in nullable,
                        "restricted" if n == "gross_pay" else "internal",
                        json.dumps(synonyms.get(n, [])),
                    ),
                )
                for n, t, d in props
            )
    if table == "ontology_relationship_types":
        rows = [(r[2], (r[1].lower(), *r)) for r in relationships]
    if table == "ontology_action_types":
        rows = [
            (
                "AppLicense",
                (
                    "review_license",
                    "AppLicense",
                    "Review license",
                    "Illustrative offboarding review for a software assignment.",
                    json.dumps(
                        {
                            "type": "object",
                            "required": ["license_id"],
                            "properties": {"license_id": {"type": "string"}},
                        }
                    ),
                    "license.review",
                    "descriptor_only",
                ),
            )
        ]
    return rows


def generate():
    ddl = []
    seeds = []
    tables = {obj: (tbl, fields[0][0]) for obj, tbl, _, _, fields in objects}
    for obj, table, domain, desc, fields in objects:
        cols = [
            f"  {n} {t}"
            + ("" if (obj, n) in nullable else " NOT NULL")
            + f" COMMENT {quote(d)}"
            for n, t, d in fields
        ]
        cols.append(f"  PRIMARY KEY ({fields[0][0]})")
        for n, _, _ in fields[1:]:
            target = {
                "department_id": "Department",
                "manager_id": "Employee",
                "employee_id": "Employee",
                "app_id": "Application",
            }.get(n)
            if target and target != obj:
                parent, pk = tables[target]
                cols.append(f"  FOREIGN KEY ({n}) REFERENCES {P}{parent} ({pk})")
        ddl.append(
            f"CREATE TABLE IF NOT EXISTS {P}{table} (\n"
            + ",\n".join(cols)
            + f"\n) USING DELTA COMMENT {quote(desc)};"
        )
        seeds.append(merge(table, fields, [fields[0][0]], business[table]))
    phases = [[], []]
    for table, columns in meta.items():
        fields = [
            (c, {"nullable": "BOOLEAN", "version": "INT"}.get(c, "STRING"))
            for c in columns.split()
        ]
        keys = columns.split()[: 2 if table == "ontology_properties" else 1]
        cols = [
            f"  {c} {t} NOT NULL COMMENT {quote(c.replace('_', ' ').capitalize())}"
            for c, t in fields
        ]
        ddl.append(
            f"CREATE TABLE IF NOT EXISTS {P}{table} (\n"
            + ",\n".join(cols)
            + ",\n  PRIMARY KEY ("
            + ", ".join(keys)
            + ")\n) USING DELTA COMMENT "
            + quote(table.replace("_", " ").capitalize())
            + ";"
        )
        rows = metadata_rows(table)
        for phase, onboard in enumerate((False, True)):
            part = [row for obj, row in rows if (obj == "Expense") == onboard]
            if part:
                phases[phase].append(merge(table, fields, keys, part))
    write("01_tables.sql", ddl)
    write("02_records.sql", seeds)
    write("03_registry.sql", phases[0])
    write("04_register_expense.sql", phases[1])


if __name__ == "__main__":
    generate()
