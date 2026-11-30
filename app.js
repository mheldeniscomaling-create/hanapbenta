// Display logic only. Scoring rules are in score.js, sample inputs in data.js.
const NS = "http://www.w3.org/2000/svg";
const UNIT = AREA.width / 100; // meters per map unit (the map is 100 units wide)
const map = document.getElementById("map");
const overlay = document.getElementById("overlay");
const sheen = document.getElementById("sheen");
const markers = document.getElementById("markers");
const select = document.getElementById("category");
const panel = document.getElementById("panel");
const ctx = buildContext(SAMPLE_CELLS, SAMPLE_BUSINESSES, SAMPLE_PEOPLE);
let selectedId = null;
let overlayTarget; // undefined = selected cell, an object = draw around it, null = nothing
map.setAttribute("viewBox", `0 0 100 ${(AREA.height / UNIT).toFixed(2)}`);

// Six corners of a pointy-top hexagon, in map units
function hexPoints(cell, k = 1) {
  const s = (AREA.hexSize / UNIT) * k, cx = cell.cx / UNIT, cy = cell.cy / UNIT;
  return [0, 1, 2, 3, 4, 5].map(i => {
    const ang = (Math.PI / 180) * (60 * i - 30);
    return (cx + s * Math.cos(ang)).toFixed(2) + "," + (cy + s * Math.sin(ang)).toFixed(2);
  }).join(" ");
}

CONFIG.categories.forEach(c => select.add(new Option(c.label, c.id)));
const cat = () => categoryOf(select.value);
const km = m => (m >= 1000 ? m / 1000 + " km" : m + " m");
const num = n => n.toLocaleString("en-US");
const pctOf = v => Math.round(v * 100);
const sel = () => SAMPLE_CELLS.find(c => c.id === selectedId);

function shortLabel(cell, a) {
  if (a.status === "no-score") return `Cell ${cell.id}, ${cat().label}: Not enough data to judge. No score shown.`;
  return `Cell ${cell.id}, ${cat().label}: ${a.cls.label}.`;
}

function caveatFor(cls) {
  if (cls.key === "green" || cls.key === "yellow") {
    return "Low competition can also mean missing records or low demand. Treat this as a place to investigate, not a guaranteed opportunity.";
  }
  return "This is a relatively high concentration of similar businesses. It does not mean any business will fail. Check prices and how nearby businesses differ.";
}

function howSteps(extra) {
  return `<details><summary>How was this calculated?</summary><ol>${extra}
    <li>Checks come first. Completeness below ${pctOf(CONFIG.gate)}%: no score. Fewer than ${num(CONFIG.minResidents)} residents in the circle: no score. From ${pctOf(CONFIG.gate)}% to ${pctOf(CONFIG.confident)}%: color with a low-confidence outline.</li>
    <li>Reference ratio for ${cat().label.toLowerCase()}: R<sub>ref</sub> = ${ctx.refs[cat().id].toFixed(2)}, the median of sample cells with enough data.</li></ol></details>`;
}

function renderPanel(cell) {
  const c = cat();
  const a = assess(cell, c.id, ctx);
  const pct = pctOf(cell.completeness);
  const bar = `<div class="bar" aria-hidden="true"><span style="width:${pct}%"></span></div>`;
  const source = `<p class="meta">Data source: sample data (not real). Updated: demo only.</p>`;

  if (a.status === "no-score") {
    const small = a.reason === "small-demand-base";
    const summary = small
      ? `Only about ${num(a.residents)} residents are estimated within ${km(c.radius)}, fewer than the ${num(CONFIG.minResidents)} needed to compare competition fairly, so we do not show a score.`
      : `Only about ${pct}% of the data we would need for this area is surveyed or cross-checked, so we do not show a score. This does not mean there are no competitors.`;
    const caveat = small
      ? "Too few residents makes any ratio unreliable. Check who else visits this area before drawing conclusions."
      : "A low count here may be missing records. Survey this area on foot before relying on any map.";
    panel.innerHTML = `
      <h2>Cell ${cell.id}</h2><p class="sub">${c.label}, catchment about ${km(c.radius)}</p>
      <div class="badges"><span class="badge">Not enough data to judge</span></div>
      <p class="summary">${summary}</p>
      <dl class="figs"><div class="fig wide"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div></dl>
      ${source}
      <p class="caveat">${caveat}</p>
      ${howSteps("")}`;
    return;
  }

  const low = a.confidence === "low";
  const score = Math.round(a.score);
  const R = a.ratio.toFixed(2);
  panel.innerHTML = `
    <h2>Cell ${cell.id}</h2><p class="sub">${c.label}, catchment about ${km(c.radius)}</p>
    <div class="badges"><span class="badge ${a.cls.key}">${a.cls.label} &middot; ${score} of 100</span>${low ? '<span class="badge low">Low confidence</span>' : ""}</div>
    <p class="summary">${a.competitors} similar or related businesses are listed within ${km(c.radius)}, for roughly ${num(a.residents)} residents. That is a ${a.cls.label.toLowerCase()} level of competition relative to demand.${low ? " The data here is incomplete, so treat the score as a rough range." : ""}</p>
    <dl class="figs">
      <div class="fig"><dt>Businesses counted</dt><dd>${a.competitors}</dd></div>
      <div class="fig"><dt>Weighted pressure (CP)</dt><dd>${a.cp.toFixed(1)}</dd></div>
      <div class="fig"><dt>Residents in circle</dt><dd>${num(a.residents)}</dd></div>
      <div class="fig"><dt>Per 1,000 residents</dt><dd>${R}</dd></div>
      <div class="fig wide"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div>
    </dl>
    ${source}
    <p class="caveat">${caveatFor(a.cls)}</p>
    ${howSteps(`<li>Draw a circle of about ${km(c.radius)} around the cell and count similar or related businesses: ${a.competitors}.</li>
      <li>Weight each one by category similarity, record reliability, and distance. Competitive pressure CP = ${a.cp.toFixed(1)}.</li>
      <li>Add up residents inside the circle: ${num(a.residents)}.</li>
      <li>R = CP &divide; (residents &divide; 1,000) = ${R}.</li>
      <li>Score = 100 &times; R &divide; (R + R<sub>ref</sub>) = 100 &times; ${R} &divide; (${R} + ${a.ref.toFixed(2)}) &asymp; ${score}.</li>`)}`;
}

function drawOverlay(cell) {
  overlay.replaceChildren();
  if (!cell) return;
  const c = cat();
  const ring = document.createElementNS(NS, "circle");
  ring.setAttribute("cx", cell.cx / UNIT);
  ring.setAttribute("cy", cell.cy / UNIT);
  ring.setAttribute("r", c.radius / UNIT);
  ring.setAttribute("class", "catch");
  overlay.appendChild(ring);
  gather(cell, c.id, ctx).nearby.forEach(n => {
    const d = document.createElementNS(NS, "circle");
    d.setAttribute("cx", n.b.x / UNIT);
    d.setAttribute("cy", n.b.y / UNIT);
    d.setAttribute("r", 0.9);
    d.setAttribute("class", n.s === 1 ? "dot" : "dot rel");
    overlay.appendChild(d);
  });
}

function defaultPick(cell) {
  selectedId = cell.id;
  render();
  renderPanel(cell);
  const el = map.querySelector(`[data-id="${cell.id}"]`);
  if (el) el.focus();
}
// Hooks so listings.js can change what a click does and what is drawn on top of the map
let onCellPick = defaultPick;
let afterRender = () => {};
let onCategoryChange = () => { const cell = sel(); if (cell) renderPanel(cell); };

function render() {
  map.querySelectorAll(".cell").forEach(n => n.remove());
  sheen.replaceChildren();
  SAMPLE_CELLS.forEach(cell => {
    const a = assess(cell, cat().id, ctx);
    const r = document.createElementNS(NS, "polygon");
    r.setAttribute("points", hexPoints(cell, 0.94)); // slightly smaller so the dark map shows between cells
    r.setAttribute("tabindex", 0);
    r.setAttribute("role", "button");
    r.dataset.id = cell.id;
    let cls = "cell ";
    if (a.status === "no-score") {
      cls += "gray"; // gate: never a color without a score
    } else {
      cls += a.cls.key;
      if (a.confidence === "low") cls += " low";
    }
    if (cell.id === selectedId) cls += " selected";
    r.setAttribute("class", cls);
    r.setAttribute("aria-label", shortLabel(cell, a));
    r.addEventListener("click", e => onCellPick(cell, e));
    r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCellPick(cell, null); } });
    map.insertBefore(r, sheen);
    if (a.status === "scored") { // glass highlight on top of colored cells
      const g = document.createElementNS(NS, "polygon");
      g.setAttribute("points", hexPoints(cell, 0.94));
      g.setAttribute("class", "sheen");
      sheen.appendChild(g);
    }
  });
  drawOverlay(overlayTarget === undefined ? sel() : overlayTarget);
  afterRender();
}

select.addEventListener("change", () => { render(); onCategoryChange(); });
render();