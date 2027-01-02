// A fixed business clock keeps overdue and freshness decisions reproducible.
// Amounts are whole USD. Dates are business dates, timestamps are UTC.
export const asOf = "2026-12-01T12:00:00Z";

export function snapshot() {
  const customers = [],
    orders = [],
    items = [],
    deliveries = [],
    shipments = [],
    invoices = [],
    bills = [],
    receipts = [],
    notes = [];
  // Each shipment specifies quantities for the two order items. A single
  // invoice can cover several shipments. A hold applies to the last delivery.
  const cases = [
    {
      name: "Aster Robotics",
      city: "Austin",
      ordered: [80, 40],
      shipped: [
        [60, 30],
        [20, 10],
      ],
      due: "2026-11-25",
      paid: [18000, 12000],
      hold: "The second shipment arrived without a signed proof of delivery. Keep billing on hold until the receiving team sends a signed copy.",
    },
    {
      name: "Juniper Supply",
      city: "Portland",
      ordered: [40, 20],
      shipped: [
        [20, 10],
        [20, 10],
      ],
      due: "2026-11-28",
      paid: [24000],
    },
    {
      name: "Bayside Works",
      city: "Oakland",
      ordered: [50, 25],
      shipped: [[30, 15]],
      due: "2026-12-12",
      paid: [],
    },
    {
      name: "Marlow Electric",
      city: "Denver",
      ordered: [24, 12],
      shipped: [[24, 12]],
      paid: [],
      hold: "The customer's purchase order is missing a cost center. Hold billing until the buyer provides the corrected document.",
    },
    {
      name: "Summit Controls",
      city: "Reno",
      ordered: [60, 20],
      shipped: [
        [40, 20],
        [20, 0],
      ],
      due: "2026-11-19",
      paid: [],
    },
    {
      name: "Fieldstone Labs",
      city: "Boston",
      ordered: [20, 12],
      shipped: [],
      paid: [],
    },
  ];
  const products = [
    { id: "MC-400", name: "Motor controller", price: 500 },
    { id: "SX-20", name: "Sensor kit", price: 200 },
  ];
  cases.forEach(({ name, city, ordered, shipped, due, paid, hold }, i) => {
    const customer = "C" + (2430 + i),
      order = "SO-" + (10482 + i),
      invoice = "INV-" + (7681 + i);
    customers.push({ id: customer, name, city });
    orders.push({
      id: order,
      customer,
      date: "2026-10-" + (10 + i),
      currency: "USD",
    });
    const lines = ordered.map((qty, k) => ({
      id: order + "/" + (k + 1) * 10,
      order,
      product: products[k].id,
      qty,
      unitPrice: products[k].price,
    }));
    items.push(...lines);
    if (due) invoices.push({ id: invoice, order, date: "2026-11-06", due });
    shipped.forEach((quantities, j) => {
      const delivery = "DL-" + (8041 + i * 2 + j);
      const blocked = Boolean(hold && j === shipped.length - 1);
      deliveries.push({
        id: delivery,
        issueDate: "2026-11-0" + (2 + 3 * j),
        blocked,
      });
      if (blocked)
        notes.push({
          id: "N-" + (631 + i),
          delivery,
          author: "Shipping desk",
          date: "2026-11-07",
          text: hold,
        });
      quantities.forEach((qty, k) => {
        if (!qty) return;
        const shipment = delivery + "/" + (k + 1) * 10;
        shipments.push({ id: shipment, delivery, item: lines[k].id, qty });
        if (!blocked)
          bills.push({
            id: invoice + "/" + (j * 2 + k + 1) * 10,
            invoice,
            shipment,
            qty,
            amount: qty * lines[k].unitPrice,
          });
      });
    });
    paid.forEach((amount, k) =>
      receipts.push({
        id: "RC-" + (9321 + 2 * i + k),
        invoice,
        date: "2026-11-" + (17 + k * 6),
        amount,
      }),
    );
  });
  return {
    customers,
    orders,
    items,
    products,
    deliveries,
    shipments,
    invoices,
    bills,
    receipts,
    notes,
  };
}
