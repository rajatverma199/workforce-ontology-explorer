# Workforce Graph

**[Try the live demo](https://ontology-explorer.rajver.chatgpt.site/workforce.html)** · [Ask a workforce question](https://ontology-explorer.rajver.chatgpt.site/workforce.html#semantics) · [Test access rules](https://ontology-explorer.rajver.chatgpt.site/workforce.html#governance)

No sign-in or installation required. The graph opens while Python and SQLite load in your browser. Questions and preview changes stay in the current tab. Reload the page to start over.

Conversational analytics depends on more than a model’s ability to generate SQL. It requires a shared understanding of the business, consistent definitions of metrics, and explicit rules governing access to information.

An **ontology** defines what business objects exist and how they relate. A **semantic layer** defines how business concepts are measured. **Governance** determines what information a user is entitled to access and how the system should respond when access is restricted.

I built Workforce Graph to demonstrate how these three capabilities come together in a working conversational analytics experience.

> Which former employees still hold paid licenses?

HR knows who left. IT knows which software assignments are active. To answer the question, we need to connect those records, decide what counts as spend, and check who can see the result.

| Layer | What it contributes to the answer |
| --- | --- |
| **Ontology** | An employee holds a license assignment for an application. The assignment carries the price and status, so a former employee can still have an active license. |
| **Semantic layer** | Monthly spend is the sum of active assignments, counted once each. Jules Fern has Relay Mail at $12 and Kepler Cloud at $48, for **$60 per month**. |
| **Governance** | In the policy simulator, an IT admin can run the license review. An employee asking the same question gets a denial before any data is read. |

That $60 is a reason to review two assignments. The data alone can’t tell us whether to revoke access.

![Ontology Explorer showing how Employee connects to departments, devices, licenses, applications, expenses and payroll](ontology-explorer.png)

## Trace an answer

1. In **Semantic Layer**, select **License cleanup** and click **Ask**. Expand **Query and parameters** to see the SQL behind the $60 total.
2. Click **Explore Jules Fern** to follow the two assignments. Switch to **Type graph** to see the same relationship defined for every employee.
3. In **Governance & Evals**, test the license question as IT Admin and then Employee. Next, select Manager and ask for the team’s devices and payroll. The simulator runs only the device query for two direct reports and explains why it withheld pay.
4. Click **Run evaluations**. The ten cases check results, access decisions, and which queries ran. A denial must make zero reads. A partial response fails if it reads payroll and merely hides it from the answer.

[View the governance simulator](governance.jpg)

## Try breaking the calculation

Ask **“What happens when license and expense rows are joined?”** Employee E001 has two licenses and two expense claims. Joining both sets on employee ID produces four rows, counting each license twice. The apparent monthly cost jumps from **$42 to $84**. The example shows how to total each set separately per employee before joining.

Other questions to try in **Semantic Layer** include the following.

| Question | Expected answer |
| --- | --- |
| How many active employees are in Engineering? | 5 |
| Which active employees have no devices assigned? | 0 of 10 |
| How much has each department claimed? | Engineering $280, Finance $110, People $80, including pending claims |

## Extend the ontology

In **Object Registry**, replay the registration of Expense. The claims already existed. Registering the object and its employee relationship lets the explorer draw a seventh node without changing the graph code.

Use **Add object** to try the same idea with course completions. Select `employee_id` as the primary key and click **Validate definition**. Validation fails because one employee completed two courses. Choose `completion_id`, validate again, and select **Publish to demo**. The graph now has eight types. Under **View metric → Run session metric**, Learning hours totals 5 for Engineering, 4 for Finance, and 2 for People.

This preview lives in your browser session. **Reset preview** removes it. The [contribution API](databricks.md#contribution-api) accepts the same JSON definition.

## How it works and where it stops

- [The registry](../prototype/catalog.py) describes objects, properties, and relationships. Flask uses the registered join keys to build an employee’s graph from relational tables. The browser renders it with [Viz.js](../prototype/static/vendor/VIZ-LICENSE).
- [Metric definitions](../prototype/semantics.py) specify what each row represents, how to aggregate it, and which dimensions to use. SQLite uses the same aggregate expressions as the Databricks metric views.
- [Question handling](../prototype/questions.py) matches supported wording to reviewed SQL and binds filter values as parameters. Unsupported questions return guidance without running a query. There is no LLM or multi-turn chat.
- [Policy rules](../prototype/policy.py) apply **only inside the governance simulator**. The explorer and question workbench are separate tools for inspecting synthetic data. A production system would need authenticated user identities and enforced data permissions across every query path.
