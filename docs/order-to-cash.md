# Order to Cash

[Explore the order](https://ontology-explorer.rajver.chatgpt.site/orders.html) · [Try stale payments](https://ontology-explorer.rajver.chatgpt.site/orders.html?mode=Stale+payments) · [Try a broken link](https://ontology-explorer.rajver.chatgpt.site/orders.html?mode=Broken+billing+link)

## Should collections follow up on $18,000?

Aster Robotics ordered $48,000 of equipment. Logistics shipped everything. Finance has received $30,000. Subtracting one total from the other leaves an $18,000 gap, but that number combines two different problems.

| Evidence for SO-10482 | Business interpretation | Who can act? |
| --- | --- | --- |
| Delivery DL-8041, invoice INV-7681 and receipts RC-9321 and RC-9322 | $36,000 invoiced less $18,000 and $12,000 collected leaves **$6,000 overdue**. The invoice was due November 25. | Collections can review the unpaid balance. |
| Delivery DL-8042 and note N-631 | **$12,000 is unbilled**. A shipping desk note explains that signed proof of delivery is missing. | Operations can request the document and review the billing block. |

The structured block is the authority for billing status. The note explains the circumstances. The demo never sends a reminder or releases a block.

## Trace the answer

1. In **Document flow**, select the invoice. Follow its items back to the first delivery. Open the hold note on the second branch.
2. In **Ontology**, inspect the delivery item. Its links to an order item and an invoice item preserve the quantities in a split shipment. **Data catalog** adds the owner, source, refresh time and permitted use of each object.
3. In **Calculation**, compare two billing rows with two receipts. Joining the two sets by invoice produces four rows and an apparent $60,000 collected. Aggregate amounts independently by invoice to get $30,000.
4. Select **Sales rep**. The demo skips the payment table. Switch back to **Finance analyst** and choose **Stale payments**. The 24-hour-old feed fails a two-hour freshness limit. In both cases, shipped and billed totals remain available while the balance is withheld.
5. Choose **Broken billing link**. One invoice item loses its delivery reference. The system withholds the invoice total and dependent measures. Open **Agent context** to inspect which rows were used, the missing key, and the relationships that still resolve. The export contains deterministic evidence for a downstream consumer. No language model runs here.

## Model and scope

The [catalog and relationships](../prototype/static/orders/model.mjs) describe ten object types. The document view groups related line items to keep the paths readable. The JSON export retains individual records and edges. All IDs in this example are unique across object types. The [fixture generator](../prototype/static/orders/fixtures.mjs) creates the same six cases on every load.

| Order | Scenario | Unshipped | Shipped, unbilled | Open invoice balance | Overdue |
| --- | --- | ---: | ---: | ---: | ---: |
| SO-10482 | Split shipment and partial payment | $0 | $12,000 | $6,000 | $6,000 |
| SO-10483 | Two deliveries on a paid invoice | $0 | $0 | $0 | $0 |
| SO-10484 | Partial shipment, within terms | $12,000 | $0 | $18,000 | $0 |
| SO-10485 | Entire delivery blocked for billing | $0 | $14,400 | $0 | $0 |
| SO-10486 | Overdue, no payments | $0 | $0 | $34,000 | $34,000 |
| SO-10487 | Awaiting shipment | $12,400 | $0 | $0 | $0 |

This example uses delivery-related billing, a familiar SAP Sales and Distribution process. The model follows the idea of copying quantities from delivery items and using agreed order prices. [SAP Help on billing data flow](https://help.sap.com/docs/SAP_S4HANA_CLOUD/e6a740f26c994f63a89b514683e060a0/e26fb6535fe6b74ce10000000a174cb4.html)

The accounting view nets allocated receipts against each invoice for analysis. Actual clearing and open-item treatment depend on how payments are posted. [SAP Help on partial payments and residual items](https://help.sap.com/docs/SAP_S4HANA_CLOUD/918bca53037f408f91a2295d04ac16bc/279bad94d6414e05aab0cacf42eb3803.html?locale=en-US)

This independent prototype uses synthetic extracts with a fixed clock of 1 December 2026 at noon UTC. It has no ERP connection. The examples assume whole USD, one payer per order, at most two deliveries and one invoice per order, with no taxes, returns, cancellations, credits, discounts or unapplied cash. Shipment means posted goods issue. An amount becomes overdue on the day after its invoice due date.

## Product choices

A table is enough to total one source. The graph earns its place when someone needs to explain which delivery, invoice, receipt and note support a decision. Keeping the source rows and deriving a graph at read time makes the joins auditable for this small dataset. A production design would need stable IDs across systems, source-level permissions, real refresh monitoring and reconciliation against the ledger.

To evaluate usefulness, ask users to assign the two amounts to their owners and cite the records. Compare time to a correct answer against a flat order report. Track incorrect collections referrals, unsupported balances under stale data, and attempts to read restricted sources. The included [tests](../tests/orders.test.mjs) check model behavior. User adoption and time savings have not been measured.
