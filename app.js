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
const status = document.getElementById("status");
let selectedId = null;

CATEGORIES.forEach(c => select.add(new Option(c.label, c.id)));

function classify(score) {
  return CONFIG.classes.find(c => score < c.max) || CONFIG.classes[CONFIG.classes.length - 1];
}

function describe(cell) {
  const cat = select.options[select.selectedIndex].text;
  if (cell.completeness < CONFIG.gate) {
    return `Cell ${cell.id}, ${cat}: Not enough data to judge. No score shown.`;
  }
  const cls = classify(cell.scores[select.value]);
  const low = cell.completeness < CONFIG.confident ? " Low confidence." : "";
  return `Cell ${cell.id}, ${cat}: ${cls.label} competition relative to demand (sample score ${cell.scores[select.value]}).${low}`;
}

function render() {
  map.querySelectorAll(".cell").forEach(n => n.remove());
  SAMPLE_CELLS.forEach(cell => {
    const r = document.createElementNS(NS, "rect");
    r.setAttribute("x", cell.col * 10 + 0.5);
    r.setAttribute("y", cell.row * 10 + 0.5);
    r.setAttribute("width", 9);
    r.setAttribute("height", 9);
    r.setAttribute("rx", 1);
    r.setAttribute("tabindex", 0); r.dataset.id = cell.id;
    r.setAttribute("role", "button");
    let cls = "cell ";
    if (cell.completeness < CONFIG.gate) {
      cls += "gray"; // gate: never show a color below this
    } else {
      cls += classify(cell.scores[select.value]).key;
      if (cell.completeness < CONFIG.confident) cls += " low";
    }
    if (cell.id === selectedId) cls += " selected";
    r.setAttribute("class", cls);
    r.setAttribute("aria-label", describe(cell));
    const pick = () => { selectedId = cell.id; status.textContent = describe(cell); render(); map.querySelector(`[data-id="${cell.id}"]`).focus(); };
    r.addEventListener("click", pick);
    r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    map.appendChild(r);
  });
}

select.addEventListener("change", () => {
  const cell = SAMPLE_CELLS.find(c => c.id === selectedId);
  if (cell) status.textContent = describe(cell);
  render();
});
render();
