// All scoring rules live here, in one place. Change thresholds in CONFIG only.
const CONFIG = {
  gate: 0.5,          // completeness below this: no score, gray hatched
  confident: 0.7,     // below this: color shown with a low-confidence badge
  minResidents: 500,  // minimum demand base: fewer residents nearby means no score
  refRatio: 0.5 ,      // reference ratio R_ref (sample value; pilot plan: median ratio of well-covered areas)
  classes: [
    { max: 25, key: "green", label: "Lower" },
    { max: 50, key: "yellow", label: "Moderate" },
    { max: 75, key: "orange", label: "High" },
    { max: 100, key: "red", label: "Very high" }
  ]
};

// R = competitors per 1,000 residents
function computeRatio(competitors, residents) {
  return competitors / (residents / 1000);
}

// S = 100 x R / (R + R_ref), always between 0 and 100
function computeScore(ratio) {
  return (100 * ratio) / (ratio + CONFIG.refRatio);
}

function classify(score) {
  return CONFIG.classes.find(c => score < c.max) || CONFIG.classes[CONFIG.classes.length - 1];
}

// Decide what to show for one cell and category. The gate checks come first.
function assess(cell, catId) {
  const d = cell.data[catId];
  const base = { competitors: d.competitors, residents: d.residents, completeness: cell.completeness };
  if (cell.completeness < CONFIG.gate) return { ...base, status: "no-score", reason: "incomplete" };
  if (d.residents < CONFIG.minResidents) return { ...base, status: "no-score", reason: "small-demand-base" };
  const ratio = computeRatio(d.competitors, d.residents);
  const score = computeScore(ratio);
  return {
    ...base, status: "scored", ratio, score,
    cls: classify(score),
    confidence: cell.completeness < CONFIG.confident ? "low" : "normal"
  };
}

if (typeof module !== "undefined") module.exports = { CONFIG, computeRatio, computeScore, classify, assess };