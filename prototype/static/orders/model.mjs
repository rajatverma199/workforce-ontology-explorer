import { asOf } from "./fixtures.mjs";

// Grain, ownership and refresh contract per source. These are simulated extracts.
export const catalog = {
  customers: [
    "Customer",
    "Sold-to party for the order.",
    "Master data",
    "Business partners",
    480,
    1440,
  ],
  orders: [
    "Sales order",
    "A customer commitment in one currency.",
    "Sales",
    "Sales headers",
    10,
    60,
  ],
  items: [
    "Order item",
    "One product, quantity and agreed unit price on an order.",
    "Sales",
    "Sales items",
    10,
    60,
  ],
  products: [
    "Product",
    "One sellable material. Historical orders retain their own price.",
    "Master data",
    "Materials",
    480,
    1440,
  ],
  deliveries: [
    "Delivery",
    "An outbound delivery with posted goods issue. Shipment alone does not prove receipt.",
    "Logistics",
    "Delivery headers",
    15,
    60,
  ],
  shipments: [
    "Delivery item",
    "Quantity shipped against a single order item.",
    "Logistics",
    "Delivery items",
    15,
    60,
  ],
  invoices: [
    "Invoice",
    "A billing document with a payment due date.",
    "Billing",
    "Billing headers",
    20,
    60,
  ],
  bills: [
    "Invoice item",
    "Billed quantity and amount for one delivery item.",
    "Billing",
    "Billing items",
    20,
    60,
  ],
  receipts: [
    "Payment",
    "One receipt amount allocated to one invoice.",
    "Finance",
    "Receipt allocations",
    30,
    120,
  ],
  notes: [
    "Hold note",
    "A shipping desk note explaining a delivery billing block.",
    "Operations",
    "Service notes",
    45,
    240,
  ],
};
// [parent, child, foreign key on child, relationship]
export const relations = [
  ["customers", "orders", "customer", "places"],
  ["orders", "items", "order", "contains"],
  ["products", "items", "product", "identifies"],
  ["items", "shipments", "item", "fulfilled by"],
  ["deliveries", "shipments", "delivery", "contains"],
  ["deliveries", "notes", "delivery", "explained by"],
  ["shipments", "bills", "shipment", "billed as"],
  ["invoices", "bills", "invoice", "contains"],
  ["invoices", "receipts", "invoice", "paid by"],
  ["orders", "invoices", "order", "billed on"],
];
export const roles = ["Finance analyst", "Sales rep"];
export const modes = ["Current data", "Stale payments", "Broken billing link"];
export function sources(mode, role) {
  return Object.fromEntries(
    Object.entries(catalog).map(
      ([key, [name, definition, owner, source, age, limit]]) => {
        if (key === "receipts" && mode === modes[1]) age = 1440;
        const refreshed = new Date(
          Date.parse(asOf) - age * 60000,
        ).toISOString();
        const access = key !== "receipts" || role === roles[0];
        return [
          key,
          {
            name,
            definition,
            owner,
            source,
            refreshed,
            limit,
            access,
            fresh: age <= limit,
          },
        ];
      },
    ),
  );
}

const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0);
const index = (rows) => new Map(rows.map((r) => [r.id, r]));
export function trace(db, id, role = roles[0], mode = modes[0]) {
  if (!roles.includes(role) || !modes.includes(mode))
    throw Error("Unknown policy or scenario");
  const meta = sources(mode, role);
  const reads = [];
  function read(key) {
    if (!meta[key].access || !meta[key].fresh)
      throw Error("Source unavailable");
    reads.push(key);
    return db[key];
  }
  const order = read("orders").find((r) => r.id === id);
  if (!order) throw Error("Unknown order");
  const customer = read("customers").find((c) => c.id === order.customer);
  const items = read("items").filter((x) => x.order === id);
  const products = read("products").filter((p) =>
    items.some((x) => x.product === p.id),
  );
  const byItem = index(items);
  const shipments = read("shipments").filter((s) => byItem.has(s.item));
  const byShip = index(shipments);
  const deliveries = read("deliveries").filter((d) =>
    shipments.some((s) => s.delivery === d.id),
  );
  const notes = read("notes").filter((n) =>
    deliveries.some((d) => d.id === n.delivery),
  );
  const invoices = read("invoices").filter((i) => i.order === id);
  const byInvoice = index(invoices);
  const bills = read("bills")
    .filter((b) => byInvoice.has(b.invoice))
    .map((b, i) =>
      mode === modes[2] && i === 0 ? { ...b, shipment: "DL-UNKNOWN/10" } : b,
    );
  const broken = bills.find((b) => !byShip.has(b.shipment));
  const reason = broken
    ? `Billing item ${broken.id} refers to missing delivery item ${broken.shipment}. Repair the reference before reconciliation.`
    : !meta.receipts.access
      ? "Sales reps can inspect shipments and invoices. Only Finance can read payments and balances."
      : !meta.receipts.fresh
        ? "Payments are 24 hours old. The Finance limit is 2 hours. Refresh the feed before reporting a balance."
        : null;
  const receipts = reason
    ? []
    : read("receipts").filter((r) => byInvoice.has(r.invoice));
  const value = (s) => s.qty * byItem.get(s.item).unitPrice;
  const shipped = sum(shipments, value);
  const ordered = sum(items, (x) => x.qty * x.unitPrice);
  const billed = broken ? null : sum(bills, (b) => b.amount);
  const paid = reason ? null : sum(receipts, (r) => r.amount);
  const balances = invoices.map((i) => {
    const total = broken
      ? null
      : sum(
          bills.filter((b) => b.invoice === i.id),
          (b) => b.amount,
        );
    const open = reason
      ? null
      : total -
        sum(
          receipts.filter((r) => r.invoice === i.id),
          (r) => r.amount,
        );
    return {
      id: i.id,
      total,
      open,
      daysLate: Math.max(
        0,
        Math.floor((Date.parse(asOf) - Date.parse(i.due)) / 86400000),
      ),
    };
  });
  const overdue = reason
    ? null
    : sum(balances, (x) => (x.daysLate ? x.open : 0));
  const unbilled = broken ? null : shipped - billed;
  const open = reason ? null : billed - paid;
  const totals = {
    ordered,
    shipped,
    billed,
    paid,
    unshipped: ordered - shipped,
    unbilled,
    open,
    overdue,
  };
  const rows = {
    orders: [order],
    customers: [customer],
    items,
    products,
    deliveries,
    shipments,
    invoices,
    bills,
    notes,
  };
  if (!reason) rows.receipts = receipts;
  const evidence = Object.fromEntries(
    Object.entries(rows).map(([key, list]) => [key, list.map((r) => r.id)]),
  );
  // Materialize only links resolved within the role's evidence. The original
  // missing key stays on the billing row for diagnosis, never as a valid edge.
  const links = relations.flatMap(([parent, child, fk, relationship]) => {
    const ids = new Set(evidence[parent]);
    return (rows[child] || [])
      .filter((row) => ids.has(row[fk]))
      .map((row) => ({
        from: row[fk],
        relationship,
        to: row.id,
        via: child + "." + fk,
      }));
  });
  const context = {
    asOf,
    role,
    order: id,
    currency: order.currency,
    decision: broken
      ? "broken link"
      : !meta.receipts.access
        ? "restricted"
        : reason
          ? "stale"
          : "verified",
    reason,
    totals,
    balances,
    evidence,
    links,
    reads,
    sources: meta,
    rows,
  };
  return context;
}
