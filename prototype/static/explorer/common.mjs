const paths = {
  graph:
    '<circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8 11 7-5M8 13l7 5"/>',
  orders: '<path d="M5 4h3m8 0h3v17H5V4m3-2h8v5H8zM9 12h6m-6 4h4"/>',
  products:
    '<path d="m3 7 9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10M8 4.5l9 5"/>',
  items: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
  customers: '<path d="M3 21h18M5 21V3h10v18m0-13h4v13M9 7h2M9 11h2M9 15h2"/>',
  deliveries:
    '<path d="M3 18H2V5h12v13H8m6 0h2m-2-9h4l4 5v4h-1"/><circle cx="5.5" cy="18" r="2.4"/><circle cx="18.5" cy="18" r="2.4"/>',
  invoices:
    '<path d="M5 2l3 2 4-2 4 2 3-2v20l-3-2-4 2-4-2-3 2zM9 9h6m-6 5h5"/>',
  receipts:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.1m11.9 0h.1"/>',
  notes: '<path d="M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8m-8 4h4"/>',
  employee:
    '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21v-1a7 6 0 0 1 14 0v1m0-17a4 4 0 0 1 0 8m2 3q4 1 4 6"/>',
  device:
    '<rect x="4" y="4" width="16" height="13" rx="1"/><path d="M2 20h20"/>',
  key: '<circle cx="8" cy="15" r="5"/><path d="m12 12 9-9m-4 4 3 3m-6 0 2 2"/>',
  source:
    '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  book: '<path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15"/>',
  shield: '<path d="m12 2 9 4v5q0 7-9 11-9-4-9-11V6zM8 12l3 3 5-6"/>',
  calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 7h6m-6 5h1m4 0h1m-6 5h1m4 0h1"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  github:
    '<path d="M9 22v-4c-4 1-4-2-6-3m12 7v-4a4 4 0 0 0-1-3c4-.5 7-2 7-7a6 6 0 0 0-2-4c.2-1 .2-2-.2-3l-4 2a14 14 0 0 0-6 0l-4-2c-.4 1-.4 2-.2 3A6 6 0 0 0 3 8c0 5 3 6.5 7 7a4 4 0 0 0-1 3"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">${paths[{ shipments: "products", bills: "invoices" }[name] || name]}</svg>`;
export function header(section = "") {
  return `<header class="mast"><div class="wrap">
    <a class="brand" href="./"><svg viewBox="0 0 42 42" aria-hidden="true"><path d="m5 32 16-26 16 26H5Zm9-8h14M14 18l9 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>Ontology Explorer</a>
    ${section ? '<span class="section">' + section + '</span><a class="switch" href="./">All domains</a>' : ""}
    <a class="github" href="https://github.com/rajatverma199/ontology-explorer">${icon("github")} GitHub</a>
    </div></header>`;
}
