// Thresholds live in one config object (Step 3 will move more rules here).
const CONFIG = {
  gate: 0.5,        // below this: no score, gray hatched
  confident: 0.7,   // below this: color with low-confidence outline
  classes: [
    { max: 25, key: "green", label: "Lower" },
    { max: 50, key: "yellow", label: "Moderate" },
    { max: 75, key: "orange", label: "High" },
    { max: 100, key: "red", label: "Very high" }
  ]
};

const NS = "http://www.w3.org/2000/svg";
const map = document.getElementById("map");
const select = document.getElementById("category");
const panel = document.getElementById("panel");
let selectedId = null;

CATEGORIES.forEach(c => select.add(new Option(c.label, c.id)));
const cat = () => CATEGORIES.find(c => c.id === select.value);
const km = m => (m >= 1000 ? m / 1000 + " km" : m + " m");
const num = n => n.toLocaleString("en-US");

function classify(score) {
  return CONFIG.classes.find(c => score < c.max) || CONFIG.classes[CONFIG.classes.length - 1];
}

function shortLabel(cell) {
  if (cell.completeness < CONFIG.gate) return `Cell ${cell.id}, ${cat().label}: Not enough data to judge. No score shown.`;
  return `Cell ${cell.id}, ${cat().label}: ${classify(cell.data[cat().id].score).label}.`;
}

function caveatFor(cls) {
  if (cls.key === "green" || cls.key === "yellow") {
    return "Low competition can also mean missing records or low demand. Treat this as a place to investigate, not a guaranteed opportunity.";
  }
  return "This is a relatively high concentration of similar businesses. It does not mean any business will fail. Check prices and how nearby businesses differ.";
}

function renderPanel(cell) {
  const c = cat();
  const pct = Math.round(cell.completeness * 100);
  const bar = `<div class="bar" aria-hidden="true"><span style="width:${pct}%"></span></div>`;
  const how = (extra) => `<details><summary>How was this calculated?</summary><ol>${extra}
    <li>Data completeness is checked first. Below ${CONFIG.gate * 100}% we show no score. From ${CONFIG.gate * 100}% to ${CONFIG.confident * 100}% we show the color with a low-confidence outline.</li></ol></details>`;
  const source = `<p class="meta">Data source: sample data (not real). Updated: demo only.</p>`;

  if (cell.completeness < CONFIG.gate) {
    panel.innerHTML = `
      <h2>Cell ${cell.id}</h2><p class="sub">${c.label}</p>
      <div class="badges"><span class="badge">Not enough data to judge</span></div>
      <p class="summary">Only about ${pct}% of the data we would need for this area is surveyed or cross-checked, so we do not show a score. This does not mean there are no competitors.</p>
      <dl class="figs"><div class="fig"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div></dl>
      ${source}
      <p class="caveat">A low count here may be missing records. Survey this area on foot before relying on any map.</p>
      ${how("")}`;
    return;
  }

  const d = cell.data[c.id];
  const cls = classify(d.score);
  const low = cell.completeness < CONFIG.confident;
  panel.innerHTML = `
    <h2>Cell ${cell.id}</h2><p class="sub">${c.label}, nearby area within about ${km(c.radius)}</p>
    <div class="badges"><span class="badge ${cls.key}">${cls.label} &middot; ${d.score} of 100</span>${low ? '<span class="badge low">Low confidence</span>' : ""}</div>
    <p class="summary">About ${d.competitors} similar businesses are listed for roughly ${num(d.residents)} residents nearby, which is a ${cls.label.toLowerCase()} level of competition relative to demand.${low ? " The data here is incomplete, so treat the score as a rough range." : ""}</p>
    <dl class="figs">
      <div class="fig"><dt>Competitors counted</dt><dd>${d.competitors}</dd></div>
      <div class="fig"><dt>Residents nearby</dt><dd>${num(d.residents)}</dd></div>
      <div class="fig"><dt>Per 1,000 residents</dt><dd>${d.ratio.toFixed(2)}</dd></div>
      <div class="fig"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div>
    </dl>
    ${source}
    <p class="caveat">${caveatFor(cls)}</p>
    ${how(`<li>Count similar businesses within about ${km(c.radius)}: ${d.competitors}.</li>
      <li>Estimate residents in that area: ${num(d.residents)}.</li>
      <li>Ratio R = competitors &divide; (residents &divide; 1,000) = ${d.ratio.toFixed(2)}.</li>
      <li>Score = 100 &times; R &divide; (R + R<sub>ref</sub>), with sample R<sub>ref</sub> = ${SAMPLE_REF_RATIO.toFixed(2)}, giving about ${d.score}.</li>`)}`;
}

function render() {
  map.querySelectorAll(".cell").forEach(n => n.remove());
  SAMPLE_CELLS.forEach(cell => {
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("x", cell.col * 10 + 0.5);
    r.setAttribute("y", cell.row * 10 + 0.5);
    r.setAttribute("width", 9);
    r.setAttribute("height", 9);
    r.setAttribute("rx", 1.2);
    r.setAttribute("tabindex", 0);
    r.dataset.id = cell.id;
    r.setAttribute("role", "button");
    let cls = "cell ";
    if (cell.completeness < CONFIG.gate) {
      cls += "gray"; // gate: never show a color below this
    } else {
      cls += classify(cell.data[cat().id].score).key;
      if (cell.completeness < CONFIG.confident) cls += " low";
    }
    if (cell.id === selectedId) cls += " selected";
    r.setAttribute("class", cls);
    r.setAttribute("aria-label", shortLabel(cell));
    const pick = () => {
      selectedId = cell.id;
      render();
      renderPanel(cell);
      map.querySelector(`[data-id="${cell.id}"]`).focus();
    };
    r.addEventListener("click", pick);
    r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    map.appendChild(r);
  });
}

select.addEventListener("change", () => {
  render();
  const cell = SAMPLE_CELLS.find(c => c.id === selectedId);
  if (cell) renderPanel(cell);
});
render();
