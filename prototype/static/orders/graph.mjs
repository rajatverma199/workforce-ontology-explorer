import { icon } from "../explorer/common.mjs";
import { relations } from "./model.mjs";

export const usd = (value) =>
  value === null ? "Withheld" : "$" + value.toLocaleString("en-US");
const coord = (x, y) => [127 + x * 285, 83 + y * 157];
const hues = {
  customers: "blue",
  deliveries: "teal",
  shipments: "teal",
  invoices: "amber",
  bills: "amber",
  receipts: "green",
  notes: "rose",
};

// Positions are in the same coordinate space as the connector SVG. Buttons
// stay native HTML for focus, selection and a linear small-screen layout.
function drawing(nodes, edges, active, types = false) {
  const height = types ? 638 : 480;
  const buttons = Object.entries(nodes).map(
    ([key, [x, y, type, title, value, sub]]) => {
      const [cx, cy] = coord(x, y);
      const style = `left:${(100 * cx) / 824}%;top:${(100 * cy) / height}%`;
      return `<button data-node="${key}" class="node ${hues[type] || "plum"}" style="${style}" aria-pressed="${active === key}">
      <span class="kind">${icon(type)}${title}</span>
      <strong>${value}</strong><small>${sub}</small>
      </button>`;
    },
  );
  const lines = edges.map(([a, b, label, style]) => {
    const [x, y] = coord(...nodes[a]),
      [tx, ty] = coord(...nodes[b]);
    let path,
      lx = (x + tx) / 2,
      ly = (y + ty) / 2;
    if (style === "around") {
      path = `M${x + 95} ${y} H791 Q805 ${y} 805 ${y + 14} V${ty - 14} Q805 ${ty} 791 ${ty} H${tx + 95}`;
      lx = 784;
      ly += 78;
    } else if (x === tx) {
      path = `M${x} ${y + 47} V${ty - 47}`;
    } else if (y === ty) {
      path = `M${x + 95} ${y} H${tx - 95}`;
    } else {
      const sign = Math.sign(ty - y);
      path = `M${x + 95} ${y} H${lx - 17} Q${lx} ${y} ${lx} ${y + 17 * sign} V${ty - 17 * sign} Q${lx} ${ty} ${lx + 17} ${ty} H${tx - 95}`;
    }
    const width = label.length * 6.5 + 12;
    return `<g class="${style === "broken" ? "broken" : active === a || active === b ? "lit" : ""}"><path d="${path}"/><rect x="${lx - width / 2}" y="${ly - 11}" width="${width}" height="22" rx="5"/><text x="${lx}" y="${ly + 4}">${label}</text></g>`;
  });
  const summary = edges
    .map(
      ([a, b, label]) => `<li>${nodes[a][4]} · ${label} · ${nodes[b][4]}</li>`,
    )
    .join("");
  return `<div class="board"><div class="drawing" style="aspect-ratio:824/${height}">
    <svg viewBox="0 0 824 ${height}" aria-hidden="true">${lines.join("")}</svg>
    ${buttons.join("")}</div>
    <details class="connections"><summary>Relationships</summary><ul>${summary}</ul></details></div>`;
}

export function ontology(ctx, active) {
  const layout = {
    customers: [0, 0],
    orders: [1, 0],
    invoices: [2, 0],
    products: [0, 1],
    items: [1, 1],
    receipts: [2, 1],
    deliveries: [0, 2],
    shipments: [1, 2],
    bills: [2, 2],
    notes: [0, 3],
  };
  const nodes = {};
  for (const [key, pos] of Object.entries(layout)) {
    const meta = ctx.sources[key];
    nodes[key] = [...pos, key, meta.owner, meta.name, meta.source];
  }
  const edges = relations.map(([a, b, , verb]) => [
    a,
    b,
    verb,
    a === "invoices" && b === "bills" ? "around" : "",
  ]);
  return drawing(nodes, edges, active, true);
}

export function flow(ctx, active) {
  const { rows: r, totals: t, balances } = ctx;
  const nodes = {
    customers: [
      0,
      0,
      "customers",
      "Customer",
      r.customers[0].name,
      r.customers[0].id,
    ],
    orders: [0, 1, "orders", "Sales order", ctx.order, usd(t.ordered)],
    items: [
      0,
      2,
      "items",
      "Order items",
      r.items.length + " line items",
      r.items.map((i) => i.product).join(" · "),
    ],
  };
  const edges = [
    ["customers", "orders", "places"],
    ["orders", "items", "contains"],
  ];
  r.deliveries.forEach((d, i) => {
    const amount = r.shipments
      .filter((s) => s.delivery === d.id)
      .reduce(
        (v, s) => v + s.qty * r.items.find((l) => l.id === s.item).unitPrice,
        0,
      );
    const key = "delivery" + i;
    nodes[key] = [
      1,
      i * 2,
      "deliveries",
      "Delivery",
      d.id,
      usd(amount) + (d.blocked ? " · On hold" : " · Shipped"),
    ];
    edges.push(["orders", key, "ships in"]);
    if (d.blocked) {
      const n = r.notes.find((n) => n.delivery === d.id);
      nodes.notes = [2, i * 2, "notes", "Hold note", n.id, "Billing blocked"];
      edges.push([key, "notes", "explained by"]);
    }
  });
  if (r.invoices.length) {
    const bill = balances[0];
    nodes.invoices = [2, 0, "invoices", "Invoice", bill.id, usd(t.billed)];
    const referenced = new Set(
      ctx.links
        .filter((link) => link.via === "bills.shipment")
        .map((link) => link.from),
    );
    r.deliveries.forEach((d, i) => {
      const lines = r.shipments.filter((s) => s.delivery === d.id);
      const matches = lines.filter((s) => referenced.has(s.id));
      if (!matches.length) return;
      const incomplete = matches.length < lines.length && t.billed === null;
      edges.push([
        "delivery" + i,
        "invoices",
        incomplete ? "link error" : "billed on",
        incomplete ? "broken" : "",
      ]);
    });
    if (t.paid === null || r.receipts.length) {
      nodes.receipts = [
        2,
        1,
        "receipts",
        "Payments",
        usd(t.paid),
        t.paid === null ? ctx.decision : r.receipts.length + " receipts",
      ];
      edges.push(["invoices", "receipts", "paid by"]);
    }
  }
  return drawing(nodes, edges, active);
}
