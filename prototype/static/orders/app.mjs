import { header, icon } from "../explorer/common.mjs";
import { snapshot } from "./fixtures.mjs";
import { trace, relations, roles, modes } from "./model.mjs";
import { flow, ontology, usd } from "./graph.mjs";

const db = snapshot();
const query = new URLSearchParams(location.search);
const initial = (name, values) =>
  values.find((v) => v === query.get(name)) || values[0];
const orderIDs = db.orders.map((o) => o.id);
const selection = {
  order: initial("order", orderIDs),
  role: initial("role", roles),
  mode: initial("mode", modes),
};
const $ = (id) => document.getElementById(id);
let ctx,
  view = "Document flow",
  active = "";
const tabs = {
  "Document flow": "graph",
  Ontology: "products",
  "Data catalog": "book",
  Calculation: "calc",
};
const metricDefs = [
  [
    "ordered",
    "Ordered",
    "orders",
    "Order items",
    "Quantity × agreed unit price, once per item.",
  ],
  [
    "shipped",
    "Shipped",
    "deliveries",
    "Delivery items",
    "Issued quantity × the referenced order item price.",
  ],
  [
    "billed",
    "Invoiced",
    "invoices",
    "Invoice items",
    "Sum billing amounts once per invoice item after checking its delivery reference.",
  ],
  [
    "paid",
    "Collected",
    "receipts",
    "Payments",
    "Count each payment allocation once, separately from invoice items.",
  ],
];
function select(key, title, values, labels = values) {
  return `<label>${title}<span><select id="${key}">${values.map((v, i) => `<option value="${v}" ${selection[key] === v ? "selected" : ""}>${labels[i]}</option>`).join("")}</select>${icon("chevron")}</span></label>`;
}
document.body.insertAdjacentHTML("afterbegin", header("Order to Cash"));
$("controls").innerHTML =
  select(
    "order",
    "Sales order",
    orderIDs,
    db.orders.map(
      (o) => o.id + " · " + db.customers.find((c) => c.id === o.customer).name,
    ),
  ) +
  select("role", "Simulate role", roles) +
  select("mode", "Data scenario", modes);

function metrics() {
  return metricDefs
    .map(([key, title, img]) => {
      const value = ctx.totals[key];
      return `<button data-view="Calculation" class="${key}"><span class="row">${icon(img)}${title}</span>
      <strong>${usd(value)}</strong><span class="track"><i style="width:${value === null ? 0 : (100 * value) / ctx.totals.ordered}%"></i></span></button>`;
    })
    .join("");
}
const status = (m) =>
  !m.access ? "Restricted" : m.fresh ? "Current" : "Stale";
const timestamp = (m) =>
  m.refreshed.slice(0, 10) + " " + m.refreshed.slice(11, 16) + " UTC";
function catalog() {
  return (
    '<div class="list"><h2>Data catalog</h2><p>Select a source to inspect its definition, keys and refresh policy.</p>' +
    Object.entries(ctx.sources)
      .map(
        ([
          key,
          m,
        ]) => `<button data-node="${key}" aria-pressed="${active === key}">
  ${icon(key)}<span><b>${m.source}</b><small>${m.owner} · ${m.name}</small></span><span class="tag ${status(m)}">${status(m)}</span></button>`,
      )
      .join("") +
    "</div>"
  );
}
function breakdown() {
  const { rows: r, totals: t } = ctx;
  const line = (id, eq) =>
    `<div class="pair"><code>${id}</code><span>${eq}</span></div>`;
  const lines = [
    r.items.map((l) => line(l.id, l.qty + " × " + usd(l.unitPrice))),
    r.shipments.map((s) =>
      line(
        s.id,
        s.qty + " × " + usd(r.items.find((l) => l.id === s.item).unitPrice),
      ),
    ),
    t.billed === null ? [] : r.bills.map((b) => line(b.id, usd(b.amount))),
    (r.receipts || []).map((p) => line(p.id, usd(p.amount))),
  ];
  return (
    '<div class="list"><h2>Calculation</h2><p>Each total uses its own set of rows. All amounts are in USD.</p>' +
    metricDefs
      .map(
        (
          [key, title, , grain, definition],
          i,
        ) => `<section><h3 class="pair">${title}<span>${usd(t[key])}</span></h3><p>${grain} · ${definition}</p>
    ${lines[i].join("") || (t[key] === null ? "Source withheld" : "No matching records")}</section>`,
      )
      .join("") +
    `<section><h3>Why separate the totals?</h3><p>${
      r.bills.length > 1 && r.receipts?.length
        ? `Joining ${r.bills.length} invoice items to ${r.receipts.length} receipts by invoice would report ${usd(t.paid * r.bills.length)} collected. Each receipt would appear ${r.bills.length} times.`
        : "Joining invoice items directly to receipts can duplicate payments. Total each side by invoice before comparing them."
    }</p></section></div>`
  );
}
function jump(key, title) {
  return `<button class="jump" data-target="${key}">${title}</button>`;
}
function insight() {
  const { totals: t, rows: r, balances } = ctx;
  const hold = r.notes[0];
  const block = (title, amount, body) =>
    `<section class="answer"><h3 class="pair"><span>${title}</span>${usd(amount)}</h3><p>${body}</p></section>`;
  return `<div class="row kicker">${icon("graph")} Order insight</div>
    <h2>How much is overdue?</h2>
    <p class="big">${usd(t.overdue)}</p>
    <p>${
      ctx.reason ||
      (t.overdue
        ? `${jump("invoices", balances[0].id)} was due ${balances[0].daysLate} days ago. ${usd(t.billed)} invoiced less ${jump("receipts", usd(t.paid))} collected leaves ${usd(t.open)} open.`
        : t.open
          ? "The unpaid invoice is due on " + r.invoices[0].due + "."
          : t.billed
            ? "The invoice is fully paid."
            : "No invoice has been issued.")
    }</p>
    ${
      t.unbilled
        ? block(
            "Shipped, unbilled",
            t.unbilled,
            hold
              ? `${jump("delivery" + r.deliveries.findIndex((d) => d.id === hold.delivery), hold.delivery)} has a billing block. ${jump("notes", "Read the hold note")} before following up with the customer.`
              : "These goods have shipped without an invoice.",
          )
        : ""
    }
    ${t.unshipped ? block("Yet to ship", t.unshipped, "Ordered value less shipped value. This amount is outside receivables.") : ""}
    ${t.open && !t.overdue ? block("Open, within terms", t.open, "Payment is still within the agreed terms.") : ""}
    ${t.overdue && t.unbilled ? `<section class="answer"><h3>Why the distinction matters</h3><p>The gap between shipped and collected is ${usd(t.shipped - t.paid)}. Only ${usd(t.overdue)} belongs with collections.</p></section>` : ""}
    <div class="actions"><button data-view="Calculation">${icon("calc")} Trace calculation</button>
    <button data-context>${icon("code")} Agent context</button></div>`;
}

function dictionary(key) {
  const m = ctx.sources[key];
  const related = relations
    .filter(([a, b]) => a === key || b === key)
    .map(
      ([a, b, fk, verb]) =>
        `<button class="reference" data-node="${a === key ? b : a}">${ctx.sources[a].name} ${verb} ${ctx.sources[b].name.toLowerCase()}<code>${a}.id = ${b}.${fk}</code></button>`,
    )
    .join("");
  return `<div class="kicker row">${icon(key)} ${m.owner}</div><h2>${m.name}</h2><p>${m.definition}</p>
    <section><h3>${m.source}</h3><p>${timestamp(m)}<br>Freshness limit · ${m.limit} min<br>Access · ${m.access ? "Allowed" : "Restricted"}</p></section>
    <section><h3>Relationships</h3>${related}</section>
    <section><h3>Records for ${ctx.order}</h3><p>${ctx.evidence[key]?.join(", ") || (ctx.evidence[key] ? "None" : ctx.reason)}</p></section>`;
}
const record = (obj) =>
  `<section>${Object.entries(obj)
    .map(
      ([k, v]) =>
        `<div class="pair"><span>${k}</span><b>${["amount", "unitPrice"].includes(k) ? usd(v) : v}</b></div>`,
    )
    .join("")}</section>`;
function inspector() {
  const r = ctx.rows;
  const delivery = active.startsWith("delivery")
    ? r.deliveries[Number(active.slice(-1))]
    : null;
  const key = delivery ? "deliveries" : active;
  const m = ctx.sources[key];
  const rows = delivery ? [delivery] : r[key] || [];
  let detail = "";
  if (key === "items")
    detail = r.products.map((p) => `<p>${p.id} · ${p.name}</p>`).join("");
  if (delivery) {
    detail =
      "<h3>Delivery items</h3>" +
      r.shipments
        .filter((s) => s.delivery === delivery.id)
        .map(record)
        .join("");
    if (delivery.blocked) detail += jump("notes", "Read hold note");
  }
  if (key === "invoices")
    detail = "<h3>Invoice items</h3>" + r.bills.map(record).join("");
  if (key === "receipts" && !rows.length)
    detail = `<section>${ctx.reason || "No receipts posted."}</section>`;
  return `<div class="kicker row">${icon(key)} Record details</div><h2>${m.name}</h2>
    <p>${m.definition}</p>
    ${rows.map(({ text, ...fields }) => (text ? `<blockquote>“${text}”</blockquote>` : "") + record(fields)).join("")}${detail}
    <section><h3>Source</h3><p>${m.owner} · ${m.source}<br>${timestamp(m)}</p>
    <button class="jump" data-source="${key}">Inspect definition and keys</button></section>`;
}
function contextPanel() {
  return `<div class="kicker row">${icon("code")} Agent context</div><h2>${ctx.decision === "verified" ? "Verified evidence" : "Answer withheld"}</h2>
    <p>${ctx.reason || "These are the permitted rows, source timestamps and totals behind the answer."}</p>
    <p>The demo uses deterministic rules. No model is called.</p>
    <div class="actions"><button data-download>Download JSON</button></div><pre></pre>`;
}
function render() {
  ctx = trace(db, selection.order, selection.role, selection.mode);
  $("metrics").innerHTML = metrics();
  $("notice").innerHTML = ctx.reason
    ? `<div class="row">${icon("shield")}${ctx.reason}</div>`
    : selection.mode === modes[2]
      ? "<div>This order has no billing items to disconnect. Select SO-10482 to test broken lineage.</div>"
      : "";
  $("views").innerHTML = Object.entries(tabs)
    .map(
      ([tab, img]) =>
        `<button data-view="${tab}" aria-pressed="${tab === view}">${icon(img)}${tab}</button>`,
    )
    .join("");
  $("canvas").innerHTML = {
    "Document flow": flow,
    Ontology: ontology,
    "Data catalog": catalog,
    Calculation: breakdown,
  }[view](ctx, active);
  const detail = $("detail");
  detail.innerHTML = active
    ? `<button data-close class="close" aria-label="Return to order insight">${icon("close")}</button>` +
      (active === "context"
        ? contextPanel()
        : view === "Document flow"
          ? inspector()
          : dictionary(active))
    : insight();
  detail.scrollTop = 0;
  if (active === "context")
    detail.querySelector("pre").textContent = JSON.stringify(ctx, null, 2);
}

$("controls").addEventListener("change", (event) => {
  selection[event.target.id] = event.target.value;
  active = "";
  history.replaceState(null, "", "?" + new URLSearchParams(selection));
  render();
});
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;
  const d = btn.dataset;
  if ("download" in d) {
    const a = document.createElement("a");
    a.download = ctx.order + "-context.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(ctx, null, 2)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  if (d.view) {
    view = d.view;
    active = "";
  }
  if (d.node) active = d.node;
  if (d.target) {
    view = "Document flow";
    active = d.target;
  }
  if (d.source) {
    view = "Data catalog";
    active = d.source;
  }
  if ("context" in d) active = "context";
  if ("close" in d) active = "";
  render();
  const dest =
    d.view ||
    d.source ||
    ("close" in d && matchMedia("(max-width: 1030px)").matches)
      ? document.querySelector('#views [aria-pressed="true"]')
      : $("detail");
  dest.focus({ preventScroll: true });
  dest.scrollIntoView({ block: dest === $("detail") ? "nearest" : "start" });
});
render();
