// Display logic only. All scoring rules are in score.js, all sample inputs in data.js.
const NS = "http://www.w3.org/2000/svg";
const map = document.getElementById("map");
const select = document.getElementById("category");
const panel = document.getElementById("panel");
let selectedId = null;

CATEGORIES.forEach(c => select.add(new Option(c.label, c.id)));
const cat = () => CATEGORIES.find(c => c.id === select.value);
const km = m => (m >= 1000 ? m / 1000 + " km" : m + " m");
const num = n => n.toLocaleString("en-US");
const pctOf = v => Math.round(v * 100);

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
    <li>Checks come first. Completeness below ${pctOf(CONFIG.gate)}%: no score. Fewer than ${num(CONFIG.minResidents)} residents nearby: no score. From ${pctOf(CONFIG.gate)}% to ${pctOf(CONFIG.confident)}%: color with a low-confidence outline.</li>
    <li>Reference ratio R<sub>ref</sub> = ${CONFIG.refRatio.toFixed(2)} (a sample value; in a real pilot it would come from the median of well-covered areas).</li></ol></details>`;
}

function renderPanel(cell) {
  const c = cat();
  const a = assess(cell, c.id);
  const pct = pctOf(cell.completeness);
  const bar = `<div class="bar" aria-hidden="true"><span style="width:${pct}%"></span></div>`;
  const source = `<p class="meta">Data source: sample data (not real). Updated: demo only.</p>`;

  if (a.status === "no-score") {
    const small = a.reason === "small-demand-base";
    const summary = small
      ? `Only about ${num(a.residents)} residents are estimated nearby, fewer than the ${num(CONFIG.minResidents)} needed to compare competition fairly, so we do not show a score.`
      : `Only about ${pct}% of the data we would need for this area is surveyed or cross-checked, so we do not show a score. This does not mean there are no competitors.`;
    const caveat = small
      ? "Too few residents makes any ratio unreliable. Check who else visits this area before drawing conclusions."
      : "A low count here may be missing records. Survey this area on foot before relying on any map.";
    panel.innerHTML = `
      <h2>Cell ${cell.id}</h2><p class="sub">${c.label}</p>
      <div class="badges"><span class="badge">Not enough data to judge</span></div>
      <p class="summary">${summary}</p>
      <dl class="figs"><div class="fig"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div></dl>
      ${source}
      <p class="caveat">${caveat}</p>
      ${howSteps("")}`;
    return;
  }

  const low = a.confidence === "low";
  const score = Math.round(a.score);
  panel.innerHTML = `
    <h2>Cell ${cell.id}</h2><p class="sub">${c.label}, nearby area within about ${km(c.radius)}</p>
    <div class="badges"><span class="badge ${a.cls.key}">${a.cls.label} &middot; ${score} of 100</span>${low ? '<span class="badge low">Low confidence</span>' : ""}</div>
    <p class="summary">About ${a.competitors} similar businesses are listed for roughly ${num(a.residents)} residents nearby, which is a ${a.cls.label.toLowerCase()} level of competition relative to demand.${low ? " The data here is incomplete, so treat the score as a rough range." : ""}</p>
    <dl class="figs">
      <div class="fig"><dt>Competitors counted</dt><dd>${a.competitors}</dd></div>
      <div class="fig"><dt>Residents nearby</dt><dd>${num(a.residents)}</dd></div>
      <div class="fig"><dt>Per 1,000 residents</dt><dd>${a.ratio.toFixed(2)}</dd></div>
      <div class="fig"><dt>Data completeness</dt><dd>${pct}%${bar}</dd></div>
    </dl>
    ${source}
    <p class="caveat">${caveatFor(a.cls)}</p>
    ${howSteps(`<li>Count similar businesses within about ${km(c.radius)}: ${a.competitors}.</li>
      <li>Estimate residents in that area: ${num(a.residents)}.</li>
      <li>Ratio R = ${a.competitors} &divide; (${num(a.residents)} &divide; 1,000) = ${a.ratio.toFixed(2)}.</li>
      <li>Score = 100 &times; R &divide; (R + R<sub>ref</sub>) = 100 &times; ${a.ratio.toFixed(2)} &divide; (${a.ratio.toFixed(2)} + ${CONFIG.refRatio.toFixed(2)}) &asymp; ${score}.</li>`)}`;
}

function render() {
  map.querySelectorAll(".cell").forEach(n => n.remove());
  SAMPLE_CELLS.forEach(cell => {
    const a = assess(cell, cat().id);
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("x", cell.col * 10 + 0.5);
    r.setAttribute("y", cell.row * 10 + 0.5);
    r.setAttribute("width", 9);
    r.setAttribute("height", 9);
    r.setAttribute("rx", 1.2);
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