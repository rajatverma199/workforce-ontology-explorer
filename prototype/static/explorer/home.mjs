import { header, icon } from "./common.mjs";
document.body.insertAdjacentHTML("afterbegin", header());

function preview(id, nodes, verbs) {
  const coords = [
    [34, 42],
    [188, 126],
    [344, 36],
    [338, 210],
  ];
  const paths = [
    "M106 100 V142 Q106 155 119 155 H188",
    "M260 126 V78 Q260 65 273 65 H344",
    "M332 155 H395 Q410 155 410 170 V210",
  ];
  const labels = [
    [108, 127],
    [300, 65],
    [410, 184],
  ];
  document.getElementById(id).innerHTML =
    `<div class="sample" aria-hidden="true">
    <svg viewBox="0 0 520 300">${paths.map((d, i) => `<path d="${d}"/><circle cx="${labels[i][0]}" cy="${labels[i][1]}" r="4"/>`).join("")}</svg>
    ${nodes.map(([img, title], i) => `<div style="left:${coords[i][0] / 5.2}%;top:${coords[i][1] / 3}%">${icon(img)}${title}</div>`).join("")}
    ${verbs.map((label, i) => `<span style="left:${labels[i][0] / 5.2}%;top:${labels[i][1] / 3}%">${label}</span>`).join("")}
  </div>`;
}
preview(
  "sales",
  [
    ["customers", "Customer"],
    ["orders", "Sales order"],
    ["deliveries", "Delivery"],
    ["invoices", "Invoice"],
  ],
  ["places", "ships in", "billed on"],
);
preview(
  "people",
  [
    ["team", "Department"],
    ["employee", "Employee"],
    ["device", "Device"],
    ["key", "License"],
  ],
  ["includes", "uses", "holds"],
);
