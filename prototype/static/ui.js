"use strict";
const $ = (s) => document.querySelector(s);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const paths = {
  explorer:
    '<circle cx="5" cy="12" r="2.4"/><circle cx="18" cy="5" r="2.4"/><circle cx="18" cy="19" r="2.4"/><path d="m7 11 9-5M7 13l9 5"/>',
  registry:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m3-13h5m-5 4h5"/>',
  semantics: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5m-18 5 9 5 9-5"/>',
  governance:
    '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  object: '<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10"/>',
  refresh: '<path d="M19 7a8 8 0 1 0 1 8M19 3v5h-5"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2m0-16a3 3 0 0 1 0 6m3 4a5 5 0 0 1 3 5"/>',
  domain:
    '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
};
const icon = (name) =>
  '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' +
  paths[name] +
  "</svg>";
const titles = {
  explorer: "Ontology Explorer",
  registry: "Object Registry",
  semantics: "Semantic Layer",
  governance: "Governance & Evals",
};
const descriptions = {
  explorer: "Explore how workforce records connect across HR, IT and Finance.",
  registry:
    "Inspect the definitions that give each business object its meaning.",
  semantics:
    "Follow a business question from its definition to its query result.",
  governance:
    "Explore access permissions and evaluate response quality.",
};
const state = {
  tab: "explorer",
  mode: "schema",
  employee: "E011",
  selected: "Employee",
  obj: "Employee",
  metric: "licenses",
  askText: null,
  persona: "Manager",
  question: "mixed",
  zoom: 1,
};
let catalog,
  graph,
  graphVersion = 0,
  loadVersion = 0;
const viz = Viz.instance();
const button = (name, act, cls = "") =>
  '<button class="' +
  cls +
  '" data-act="' +
  act +
  '">' +
  esc(name) +
  "</button>";
const chip = (s, kind = s) =>
  '<span class="chip ' +
  esc(String(kind).toLowerCase()) +
  '">' +
  esc(s) +
  "</span>";
const options = (pairs, current) =>
  Object.entries(pairs)
    .map(
      ([k, v]) =>
        '<option value="' +
        esc(k) +
        '" ' +
        (k === current ? "selected" : "") +
        ">" +
        esc(v) +
        "</option>",
    )
    .join("");
const rowsTable = (rows) => {
  if (!rows.length) return '<div class="empty">No matching rows.</div>';
  const keys = Object.keys(rows[0]);
  return (
    '<div class="tablebox"><table><thead><tr>' +
    keys.map((k) => "<th>" + esc(k.replaceAll("_", " ")) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" +
          keys
            .map(
              (k) =>
                "<td>" +
                esc(Array.isArray(r[k]) ? r[k].join(", ") : r[k]) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
};
const details = (label, body) =>
  "<details><summary>" + esc(label) + "</summary>" + body + "</details>";
const code = (s) => "<pre>" + esc(s) + "</pre>";
const detailRow = (k, v) =>
  '<div class="detailrow"><span>' +
  esc(k) +
  "</span><b>" +
  esc(v) +
  "</b></div>";
const objFor = (id) => catalog.objects.find((o) => o.object_type_id === id);
const groupFor = (id) => objFor(id)?.domain || "Other";
async function api(path, method = "GET", body) {
  if (window.browserApi) return window.browserApi(path, method, body);
  const options = { method, cache: "no-store" };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const r = await fetch("/api/" + path, options);
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw Error(body.error || "Data request failed.");
  }
  return r.json();
}
function err(e) {
  return '<div class="error" role="alert">' + esc(e.message) + "</div>";
}
function pageHeader() {
  const t = state.tab;
  $("#crumb").textContent = titles[t];
  document.title = titles[t] + " · Workforce Graph";
  for (const a of document.querySelectorAll("nav a")) {
    if (a.dataset.tab === t) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  return (
    '<section class="intro"><div><h1>' +
    esc(titles[t]) +
    "</h1><p>" +
    descriptions[t] +
    '</p></div><button data-act="refresh">' +
    icon("refresh") +
    "Refresh</button></section>"
  );
}
function stats() {
  const values = [
    ["object", catalog.objects.length, "Object types"],
    ["explorer", catalog.relationships.length, "Relationships"],
    ["domain", new Set(catalog.objects.map((o) => o.domain)).size, "Domains"],
    ["people", catalog.employees.length, "Employees"],
  ];
  return (
    '<div class="stats">' +
    values
      .map(
        ([i, n, l]) =>
          '<div class="stat"><span class="ico">' +
          icon(i) +
          "</span><div><strong>" +
          n +
          "</strong><small>" +
          l +
          "</small></div></div>",
      )
      .join("") +
    "</div>"
  );
}
function graphData(data) {
  return {
    nodes: data.objects.map((o) => ({
      id: o.object_type_id,
      type: o.object_type_id,
      label: o.name,
    })),
    edges: data.relationships.map((r) => ({
      source: r.source_type,
      target: r.target_type,
      predicate: r.predicate,
    })),
    anchor: "Employee",
  };
}
function dotSource(model, selected) {
  const q = JSON.stringify;
  const palette = {
    HR: ["#f3eaf7", "#976eaa"],
    IT: ["#e6f2ee", "#619b8b"],
    Finance: ["#fcf0e4", "#bd8a54"],
  };
  const lines = [
    'digraph {graph [bgcolor="transparent",rankdir=LR,pad=".12",ranksep=".28",nodesep=".33",splines=spline,outputorder=edgesfirst];',
    'node [shape=box,style="rounded,filled",fontname="Helvetica",fontsize=14,margin=".15,.10",penwidth=1.25];',
    'edge [color="#a294a9",arrowsize=.62,fontname="Helvetica",fontsize=9,fontcolor="#604f68",penwidth=1.25];',
  ];
  for (const n of model.nodes) {
    const [bg, border] = palette[groupFor(n.type)] || ["#eee", "#777"];
    const active = n.id === selected;
    const label =
      n.label +
      (n.id.includes(":")
        ? "\n" + (n.id === n.type + ":" + n.label ? n.type : n.id)
        : "");
    lines.push(
      q(n.id) +
        " [label=" +
        q(label) +
        ",fillcolor=" +
        q(active ? "#4e3659" : bg) +
        ",color=" +
        q(active ? "#4e3659" : border) +
        ",fontcolor=" +
        q(active ? "#ffffff" : "#342a38") +
        "];",
    );
  }
  for (const e of model.edges) {
    const target = model.nodes.find((n) => n.id === e.target);
    const left =
      e.source === model.anchor &&
      e.source !== e.target &&
      groupFor(target?.type) !== "IT";
    lines.push(
      q(left ? e.target : e.source) +
        " -> " +
        q(left ? e.source : e.target) +
        " [dir=" +
        (left ? "back" : "forward") +
        ",label=" +
        q(" " + e.predicate.replaceAll("_", " ") + " ") +
        "];",
    );
  }
  return lines.join("\n") + "}";
}
async function draw(model, el, selected, click) {
  const renderer = await viz;
  if (!el?.isConnected) return;
  const svg = renderer.renderSVGElement(dotSource(model, selected));
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "Interactive ontology graph");
  el.replaceChildren(svg);
  for (const n of svg.querySelectorAll("g.node")) {
    const id = n.querySelector("title").textContent;
    if (!click) continue;
    n.setAttribute("role", "button");
    n.setAttribute("tabindex", "0");
    n.setAttribute("aria-label", "Inspect " + id);
    n.onclick = () => click(id);
    n.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        click(id);
      }
    };
  }
}
function inspector() {
  const n = graph.nodes.find((v) => v.id === state.selected) || graph.nodes[0];
  if (!n) return "";
  const o = objFor(n.type),
    props = catalog.properties.filter((p) => p.object_type_id === n.type);
  const links = graph.edges.filter(
    (e) => e.source === n.id || e.target === n.id,
  );
  return (
    '<div class="eyebrow">' +
    (state.mode === "schema" ? "Object inspector" : "Record inspector") +
    '</div><div class="symbol">' +
    icon("object") +
    "</div><h3>" +
    esc(n.label) +
    "</h3>" +
    chip(o?.domain || "Other") +
    '<p style="margin:10px 0">' +
    esc(state.mode === "schema" ? o?.description : n.id) +
    "</p>" +
    (state.mode === "schema"
      ? detailRow("Properties", props.length) +
        detailRow("Relationships", links.length) +
        detailRow("Primary key", o?.primary_key)
      : detailRow("Object type", n.type) +
        detailRow("Visible connections", links.length) +
        Object.entries(n.record || {})
          .filter(([k]) => ["job_title", "employment_status"].includes(k))
          .map(([k, v]) => detailRow(k.replace("_", " "), v))
          .join("")) +
    '<button data-act="inspect-registry" class="btn">Open in registry</button>'
  );
}
async function updateGraph() {
  const version = ++graphVersion;
  const box = $("#canvas");
  if (!box) return;
  box.innerHTML = '<div class="loading">Reading graph…</div>';
  try {
    const model =
      state.mode === "schema"
        ? graphData(catalog)
        : await api("graph/" + encodeURIComponent(state.employee));
    if (version !== graphVersion || !box.isConnected) return;
    graph = model;
    if (!model.nodes.some((n) => n.id === state.selected))
      state.selected = model.anchor;
    const pick = (id) => {
      state.selected = id;
      $("#inspect").innerHTML = inspector();
      draw(model, box, id, pick);
    };
    await draw(model, box, state.selected, pick);
    if (!box.isConnected) return;
    $("#inspect").innerHTML = inspector();
    $("#count").textContent =
      model.nodes.length + " nodes · " + model.edges.length + " edges";
  } catch (e) {
    if (box.isConnected) box.innerHTML = err(e);
  }
}
function explorer() {
  const isSchema = state.mode === "schema";
  return (
    stats() +
    '<section class="panel"><div class="panelhead"><h2>Relationship map</h2><div class="seg"><button data-act="schema" aria-pressed="' +
    isSchema +
    '">Type graph</button><button data-act="instance" aria-pressed="' +
    !isSchema +
    '">Instance graph</button></div></div>' +
    (!isSchema
      ? '<div class="controls"><label>Employee <select data-field="employee">' +
        options(
          Object.fromEntries(
            catalog.employees.map((e) => [
              e.employee_id,
              e.name + " · " + e.employee_id + " · " + e.employment_status,
            ]),
          ),
          state.employee,
        ) +
        "</select></label></div>"
      : "") +
    '<div class="graphwrap"><div class="graphbox"><div class="canvas" id="canvas"></div><div class="strip">' +
    Array.from(new Set(catalog.objects.map((o) => o.domain)))
      .sort()
      .map(
        (d) =>
          '<span><i class="dot ' +
          esc(d.toLowerCase()) +
          '"></i>' +
          esc(d) +
          "</span>",
      )
      .join("") +
    '<span class="push" id="count"></span><button data-act="zoom" aria-label="Toggle graph zoom" title="Toggle graph zoom">±</button></div></div><aside class="inspect" id="inspect"></aside></div></section>' +
    '<section class="panel"><div class="panelhead"><div><h2>Offboarding review</h2><p class="small muted">Trace former employees to active software licenses and monthly cost.</p></div>' +
    button("Inspect license spend", "license-story") +
    "</div></section>"
  );
}
function registry() {
  if (draftContract && !catalog.contribution) return contributorForm();
  const o = objFor(state.obj) || catalog.objects[0];
  const props = catalog.properties.filter(
    (p) => p.object_type_id === o.object_type_id,
  );
  const rel = catalog.relationships.filter((r) =>
    [r.source_type, r.target_type].includes(o.object_type_id),
  );
  const acts = catalog.actions.filter(
    (a) => a.object_type_id === o.object_type_id,
  );
  return (
    previewControls() + '<div class="split"><section class="panel"><div class="panelhead"><h2>Object types</h2>' +
    chip(catalog.objects.length, "neutral") +
    '</div><div class="listbox"><input id="search" aria-label="Search objects" placeholder="Search objects…">' +
    catalog.objects
      .map(
        (obj) =>
          '<button data-object="' +
          esc(obj.object_type_id) +
          '" class="choice ' +
          (obj === o ? "active" : "") +
          '"><b>' +
          esc(obj.name) +
          "</b><small>" +
          esc(obj.domain) +
          "</small></button>",
      )
      .join("") +
    "</div></section><div>" +
    '<section class="panel"><div class="panelhead"><h2>' +
    esc(o.name) +
    "</h2>" +
    chip(o.domain) +
    '</div><div class="panelbody"><p>' +
    esc(o.description) +
    "</p>" +
    detailRow(catalog.mode === "offline" ? "Modeled UC table" : "Source table", o.source_table) +
    detailRow("Primary key", o.primary_key) +
    detailRow("Owner", o.owner) +
    detailRow("Lifecycle", o.status + " · v" + o.version) +
    "<h3>Properties</h3>" +
    rowsTable(
      props.map((p) => ({
        property: p.property_name,
        type: p.data_type,
        sensitivity: p.sensitivity,
        definition: p.description,
        synonyms: p.synonyms,
      })),
    ) +
    "<h3>Relationship contracts</h3>" +
    rowsTable(
      rel.map((r) => ({
        path: r.source_type + " → " + r.target_type,
        predicate: r.predicate,
        cardinality: r.cardinality,
        join: r.source_key + " = " + r.target_key,
      })),
    ) +
    "<h3>Action descriptors</h3>" +
    (acts.length
      ? rowsTable(
          acts.map((a) => ({
            action: a.name,
            permission: a.required_permission,
            mode: a.execution_mode,
          })),
        )
      : '<p class="muted small">No actions registered for this type.</p>') +
    details(
      "Underlying metadata rows",
      code(
        JSON.stringify(
          { object: o, properties: props, relationships: rel, actions: acts },
          null,
          2,
        ),
      ),
    ) +
    "</div></section>" +
    '<section class="panel"><div class="panelhead"><h2>Onboard the Expense object</h2>' +
    button("Replay registration", "replay") +
    '</div><div class="panelbody"><p class="muted small">Before registration, expense claims already exist in Finance. After registration, the explorer can show who submitted each claim through Employee → SUBMITS_EXPENSE → Expense. Replay the saved change to see both graphs.</p><div id="replay"></div></div></section></div></div>'
  );
}
const questionLabels = { cleanup: "License cleanup", devices: "Device gaps", headcount: "Headcount", expenses: "Expenses", fanout: "Join fanout" };
function semantics() {
  const m = catalog.metrics.find((m) => m.id === state.metric) || catalog.metrics[0];
  return (
    '<section class="panel"><div class="panelhead"><h2>Ask a workforce question</h2>' +
    chip("Reviewed SQL", "neutral") +
    '</div><div class="panelbody"><form id="ask-form"><label class="field">Your question<input id="ask-text" maxlength="400" required value="' +
    esc(state.askText ?? catalog.examples.cleanup) +
    '"></label><button type="submit" class="primary">Ask</button></form>' +
    '<div class="ask-examples"><span>Try</span>' +
    Object.keys(catalog.examples).map(key => '<button type="button" data-example="' + esc(key) + '">' + esc(questionLabels[key]) + '</button>').join("") +
    '</div><p class="small muted">Type a question about these topics. Supported wording maps to reviewed queries. Headcount and device coverage also accept a department.</p>' +
    '<div id="queryresult" class="queryresult" aria-live="polite"></div></div></section>' +
    '<div class="split"><section class="panel"><div class="panelhead"><h2>Metric catalog</h2></div><div class="listbox">' +
    catalog.metrics
      .map(
        (v) =>
          '<button data-metric="' +
          esc(v.id) +
          '" class="choice ' +
          (v.id === m.id ? "active" : "") +
          '"><b>' +
          esc(v.title) +
          "</b><small>" +
          esc(v.domain) +
          " · " +
          esc(v.grain) +
          "</small></button>",
      )
      .join("") +
    '</div></section><section class="panel"><div class="panelhead"><h2>' +
    esc(m.title) +
    "</h2>" +
    chip(m.preview ? "Session metric" : catalog.mode === "offline" ? "Local metric" : "UC metric view", "it") +
    '</div><div class="panelbody"><p>' +
    esc(m.description) +
    "</p>" +
    detailRow("Grain", m.grain) +
    detailRow("Dimensions", m.dimensions.join(", ")) +
    detailRow("Synonyms", m.synonyms.join(", ")) +
    detailRow("Relationship path", m.path) +
    code(m.expression) +
    (m.preview ? button("Run session metric", "run-contribution-metric", "primary") +
      '<div id="metric-preview" aria-live="polite"></div>' + details("Metric SQL", code(m.query)) :
      details("Databricks metric definition", code(m.ddl))) +
    details("Source joins", code(m.source)) +
    "</div></section></div>"
  );
}
function governance() {
  const qs = { ...catalog.questions };
  delete qs.fanout;
  return (
    '<section class="panel"><div class="panelhead"><h2>Permission scenario</h2></div><div class="panelbody"><div class="actions"><label class="field">Persona<select data-field="persona">' +
    options(
      Object.fromEntries(
        Object.entries(catalog.personas).map(([k, v]) => [k, k + " · " + v]),
      ),
      state.persona,
    ) +
    '</select></label><label class="field">Request<select data-field="question">' +
    options(qs, state.question) +
    "</select></label>" +
    button("Test request", "run-scenario", "primary") +
    '</div><div id="scenarioresult" class="queryresult"></div></div></section>' +
    '<section class="panel"><div class="panelhead"><h2>Evaluation suite</h2>' +
    button("Run evaluations", "run-evals") +
    '</div><div class="panelbody"><p class="small muted">Compare reference results, direct-report scope and restricted reads. Any security failure blocks release.</p><div id="evalresult"></div></div></section>' +
    '<section class="panel"><div class="panelbody"><h3>Where enforcement happens</h3><p class="small muted">The simulator selects a permitted SQL statement before it reads data. Response guidance explains withheld fields and allows a partial answer when the request is separable. The selected persona controls this simulation.</p></div></section>'
  );
}
function render() {
  graphVersion++;
  state.tab = Object.hasOwn(titles, location.hash.slice(1))
    ? location.hash.slice(1)
    : "explorer";
  $("#main").innerHTML =
    pageHeader() + { explorer, registry, semantics, governance }[state.tab]();
  if (state.tab === "explorer") updateGraph();
}
async function load(refresh = false) {
  const v = ++loadVersion;
  $("#status").hidden = false;
  $("#status").className = "source";
  $("#status").textContent = "Loading data";
  try {
    const data = await api("catalog" + (refresh ? "?refresh=1" : ""));
    if (v !== loadVersion) return;
    catalog = data;
    $("#status").className = "source ok";
    const offline = data.mode === "offline";
    $("#status").hidden = offline;
    $("#status").textContent = offline ? "" : "Unity Catalog connected";
    $("#data-source").innerHTML = offline ? (window.browserApi ? "Browser SQLite<span>Synthetic snapshot</span>" : "Local SQLite<span>Synthetic snapshot</span>") : "Databricks<span>Unity Catalog workspace</span>";
    render();
  } catch (e) {
    if (v !== loadVersion) return;
    $("#status").className = "source fail";
    $("#status").textContent = "Connection unavailable";
    $("#main").innerHTML = err(e) + button("Retry connection", "refresh");
  }
}
async function showResult(selector, trigger, work) {
  const el = $(selector);
  if (!el) return;
  trigger.disabled = true;
  el.innerHTML = '<div class="loading">Running…</div>';
  try {
    const html = await work();
    if (el.isConnected) el.innerHTML = html;
  } catch (e) {
    if (el.isConnected) el.innerHTML = err(e);
  } finally {
    trigger.disabled = false;
  }
}
let registrationData;
function replayMarkup(stage) {
  const d = registrationData.evidence;
  return (
    '<div class="seg">' +
    ["before", "after"]
      .map(
        (k) =>
          '<button data-replay="' +
          k +
          '" aria-pressed="' +
          (stage === k) +
          '">' +
          (k === "after" ? "After registration" : "Before registration") +
          "</button>",
      )
      .join("") +
    '</div><p class="small muted">' +
    esc(registrationData.source) +
    " · Version " +
    esc(d.objects.versions[stage === "after" ? 1 : 0]) +
    " · " +
    d.objects[stage].length +
    " object types · " +
    d.relationships[stage].length +
    ' relationships</p><div class="graphbox"><div class="canvas" id="replaygraph"></div></div>' +
    details("Registration SQL", code(registrationData.sql))
  );
}
function drawReplay(stage) {
  $("#replay").innerHTML = replayMarkup(stage);
  const d = registrationData.evidence;
  draw(
    graphData({
      objects: d.objects[stage],
      relationships: d.relationships[stage],
    }),
    $("#replaygraph"),
    stage === "after" ? "Expense" : "Employee",
  );
}
document.addEventListener("submit", async (event) => {
  if (event.target.id !== "ask-form") return;
  event.preventDefault();
  const form = event.target;
  const question = form.querySelector("input").value.trim();
  if (!question) return;
  const result = $("#queryresult");
  const submit = form.querySelector("button");
  submit.disabled = true;
  result.textContent = "Looking up the answer…";
  try {
    const d = await api("ask", "POST", { question });
    if (form.querySelector("input").value.trim() !== question) return;
    const link = d.intent === "cleanup" && d.rows.length === 1
      ? '<button data-record="' + esc(d.rows[0].employee_id) + '">Explore ' + esc(d.rows[0].employee) + '</button>'
      : "";
    result.innerHTML = '<p class="ask-answer">' + esc(d.answer) + '</p>' + (d.supported ?
      '<p class="small muted">' + esc(d.path) + '</p>' + link +
      (d.rows.length ? rowsTable(d.rows) : "") +
      details("Query and parameters", code(d.sql) + (Object.keys(d.parameters).length ? code(JSON.stringify(d.parameters)) : "")) : "");
  } catch (error) {
    result.innerHTML = err(error);
  } finally {
    submit.disabled = false;
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.example) {
    const input = $("#ask-text");
    state.askText = input.value = catalog.examples[b.dataset.example];
    $("#queryresult").replaceChildren();
    input.focus();
    return;
  }
  if (b.dataset.record) {
    state.employee = b.dataset.record;
    state.selected = "Employee:" + state.employee;
    state.mode = "instance";
    state.zoom = 1;
    location.hash = "explorer";
    return;
  }
  if (b.dataset.object) {
    state.obj = b.dataset.object;
    render();
    return;
  }
  if (b.dataset.metric) {
    state.metric = b.dataset.metric;
    render();
    return;
  }
  if (b.dataset.replay) {
    drawReplay(b.dataset.replay);
    return;
  }
  switch (b.dataset.act) {
    case "refresh":
      b.disabled = true;
      await load(true);
      break;
    case "instance":
    case "schema":
      state.mode = b.dataset.act;
      state.selected =
        state.mode === "schema" ? "Employee" : "Employee:" + state.employee;
      state.zoom = 1;
      render();
      break;
    case "zoom": {
      const svg = $("#canvas svg");
      if (svg) {
        state.zoom = state.zoom === 1 ? 1.6 : 1;
        svg.style.width = state.zoom * 100 + "%";
        svg.style.height = state.zoom * 100 + "%";
        svg.style.maxWidth = "none";
        $("#canvas").style.placeItems = state.zoom === 1 ? "center" : "start";
      }
      break;
    }
    case "inspect-registry":
      state.obj = graph.nodes.find((n) => n.id === state.selected).type;
      location.hash = "registry";
      break;
    case "license-story":
      state.askText = catalog.examples.cleanup;
      state.metric = "licenses";
      location.hash = "semantics";
      break;
    case "run-scenario":
      await showResult("#scenarioresult", b, async () => {
        const d = await api(
          "scenario?" +
            new URLSearchParams({
              persona: state.persona,
              question: state.question,
            }),
        );
        return (
          '<div class="resulthead">' +
          chip(d.outcome) +
          '<p class="small">' +
          esc(d.message) +
          "</p></div>" +
          (d.rows.length ? rowsTable(d.rows) : "") +
          (d.sql
            ? details("SQL executed", code(d.sql))
            : '<p class="small muted">Data reads: 0</p>')
        );
      });
      break;
    case "run-evals":
      await showResult("#evalresult", b, async () => {
        const { results } = await api("evals", "POST");
        return (
          '<div class="resulthead">' +
          chip(
            results.filter((r) => r.passed).length +
              " / " +
              results.length +
              " passed",
            results.every((r) => r.passed) ? "pass" : "fail",
          ) +
          "</div>" +
          rowsTable(
            results.map((r) => ({
              check: r.case_id,
              dimension: r.dimension,
              result: r.passed ? "PASS" : "FAIL",
              reads: r.reads,
              evidence: r.notes,
            })),
          )
        );
      });
      break;
    case "replay": {
      const el = $("#replay");
      await showResult("#replay", b, async () => {
        registrationData = await api("registration");
        return "";
      });
      if (el.isConnected && registrationData) drawReplay("before");
      break;
    }
  }
});
document.addEventListener("change", (e) => {
  const key = e.target.dataset.field;
  if (!key) return;
  state[key] = e.target.value;
  if (key === "employee") {
    state.selected = "Employee:" + state.employee;
    updateGraph();
  } else render();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "ask-text") {
    state.askText = e.target.value;
    $("#queryresult").replaceChildren();
  }
  if (e.target.id === "search") {
    const s = e.target.value.trim().toLowerCase();
    for (const b of document.querySelectorAll("[data-object]"))
      b.style.display = b.textContent.toLowerCase().includes(s) ? "" : "none";
  }
});
window.addEventListener("hashchange", () => {
  if (catalog) render();
  window.scrollTo(0, 0);
});
for (const a of document.querySelectorAll("nav a"))
  a.insertAdjacentHTML("afterbegin", icon(a.dataset.tab));
load();
