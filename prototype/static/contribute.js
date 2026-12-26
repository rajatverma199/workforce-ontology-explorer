// Object Registry's UI and engineering clients share the manifest API.
let draftContract = null;
let reviewedContract = null;

function contributorForm() {
  const c = draftContract;
  const join = c.join;
  const field = (label, name, value, limit) =>
    '<label class="field">' + esc(label) + '<input required maxlength="' + limit +
    '" name="' + name + '" value="' + esc(value) + '"></label>';
  const select = (label, name, choices, selected) =>
    '<label class="field">' + esc(label) + '<select name="' + name + '">' +
    options(choices, selected) + '</select></label>';
  const keys = {completion_id:"completion_id", employee_id:"employee_id"};
  if (reviewedContract) {
    return '<section class="panel"><div class="panelhead"><h2>Review contribution</h2>' +
      chip("Validated", "pass") + '</div><div class="panelbody">' +
      detailRow("Object", c.object) + detailRow("Owner", c.owner) + detailRow("Grain", c.grain) +
      detailRow("Relationship", "Employee → " + join.predicate + " → " + c.object) +
      detailRow("Join", "Employee.employee_id = " + c.object + "." + join.to) +
      detailRow("Metric", c.metric ? c.metric.name + " by department" : "None") +
      '<h3>Validation results</h3><ul>' + reviewedContract.checks.map(s => '<li>' + esc(s) + '</li>').join("") + '</ul>' +
      details("Engineering manifest · JSON", code(JSON.stringify(c,null,2))) +
      '<p class="small muted">Publishing adds this definition to your browser session. The shared Unity Catalog registry stays read-only.</p>' +
      '<div class="actions">' + button("Edit definition","edit-contribution") + button("Publish to demo","publish-contribution","primary") +
      '</div><div id="contribution-error" role="alert"></div></div></section>';
  }
  return '<section class="panel"><div class="panelhead"><h2>Add object</h2>' +
    button("Cancel","cancel-contribution") + '</div><form id="contribute-form" class="panelbody">' +
    '<p class="small muted">Register a source already owned by People Learning. The form builds the same JSON manifest an engineer can submit through the API.</p>' +
    '<h3>Object contract</h3><div class="contribution-grid">' +
    field("Object identifier","object",c.object,48) + field("Owning team","owner",c.owner,120) +
    select("Domain","domain",{HR:"HR",IT:"IT",Finance:"Finance"},c.domain) +
    select("Primary key","primary_key",keys,c.primary_key) + '</div>' +
    field("What does one record represent?","grain",c.grain,240) +
    detailRow("Available source","training_completions") +
    detailRow("Columns","completion_id, employee_id, course, hours") +
    '<h3>Employee relationship</h3><div class="contribution-grid">' +
    field("Predicate from Employee","predicate",join.predicate,48) +
    select("Join Employee.employee_id to","target_key",keys,join.to) + '</div>' +
    '<p class="small muted">One employee can have many completions. Each completion must resolve to one employee.</p>' +
    '<h3>Semantic metric</h3><div class="contribution-grid">' +
    select("Measure","measure",{"hours":"Sum of hours","count":"Count of completions","none":"Skip metric"},c.metric?.measure ?? "none") +
    '<label class="field">Metric name<input name="metric_name" maxlength="64" value="' + esc(c.metric?.name ?? "") +
    '" ' + (c.metric ? 'required' : 'disabled') + '></label></div>' +
    '<p class="small muted">Group the measure by department using the employee relationship.</p>' +
    '<div class="actions"><button type="submit" class="primary">Validate definition</button></div>' +
    '<div id="contribution-error" role="alert"></div></form></section>';
}

function previewControls() {
  const c=catalog.contribution;
  if (!c) return '<div class="panel"><div class="panelhead"><div><h2>Domain contributions</h2><p class="small muted">Register an object, its employee join and an optional metric.</p></div>' +
    button("Add object","add-contribution","primary") + '</div></div>';
  return '<section class="panel"><div class="panelhead"><div><h2>'+esc(c.object)+' is in your demo session</h2><p class="small muted">Reset the preview to rehearse registration again.</p></div><div class="actions">'+
    button("View type graph","contribution-graph")+(c.metric?button("View metric","contribution-metric"):"")+
    button("Reset preview","reset-contribution")+'</div></div><div id="contribution-error" role="alert"></div></section>';
}

document.addEventListener("change", e => {
  if (e.target.name !== "measure" || !e.target.closest("#contribute-form")) return;
  const name=e.target.form.elements.metric_name;
  name.disabled=e.target.value==="none";
  name.required=!name.disabled;
  if (!name.disabled && ["","Learning hours","Course completions"].includes(name.value))
    name.value=e.target.value==="hours"?"Learning hours":"Course completions";
});

document.addEventListener("submit", async e => {
  if (e.target.id!=="contribute-form") return;
  e.preventDefault();
  const form=e.target, v=new FormData(form);
  const c={...draftContract, object:v.get("object"),owner:v.get("owner"),grain:v.get("grain"),
    domain:v.get("domain"),primary_key:v.get("primary_key"),
    join:{from:"Employee.employee_id",predicate:v.get("predicate"),to:v.get("target_key")},
    metric:v.get("measure")==="none"?null:{name:v.get("metric_name"),measure:v.get("measure"),dimension:"department"}};
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;
  try {
    const review=await api("contributions/validate","POST",c);
    if (!form.isConnected) return;
    reviewedContract=review;
    draftContract=review.manifest;
    render(); window.scrollTo(0,0);
  } catch(error) {
    form.querySelector("#contribution-error").innerHTML=err(error);
  } finally {submit.disabled=false;}
});

document.addEventListener("click", async e => {
  const b=e.target.closest("button"); if (!b) return;
  switch (b.dataset.act) {
  case "add-contribution":
    draftContract=structuredClone(catalog.contribution_template);
    reviewedContract=null;render();break;
  case "edit-contribution": reviewedContract=null;render();break;
  case "cancel-contribution": draftContract=null;reviewedContract=null;render();break;
  case "publish-contribution":
  case "reset-contribution":
    b.disabled=true;
    try {
      if(b.dataset.act==="publish-contribution"){
        const {manifest}=await api("contributions/publish","POST",reviewedContract.manifest);
        state.obj=manifest.object;
      } else {
        await api("contributions","DELETE");
        state.obj="Employee";state.metric="licenses";state.selected="Employee";
      }
      draftContract=null;reviewedContract=null;await load();
    } catch(error){const el=$("#contribution-error");if(el)el.innerHTML=err(error);}
    finally {b.disabled=false;}
    break;
  case "contribution-graph":
    state.mode="schema";state.selected=catalog.contribution.object;location.hash="explorer";break;
  case "contribution-metric":state.metric="contributor_metric";location.hash="semantics";break;
  case "run-contribution-metric":
    await showResult("#metric-preview",b,async()=>rowsTable((await api("contributions/metric")).rows));
    break;
  }
});
