// All scoring rules live here. Change thresholds, radii and similarity in CONFIG only.
const CONFIG = {
  gate: 0.5,          // completeness below this: no score, gray hatched
  confident: 0.7,     // below this: color shown with a low-confidence badge
  minResidents: 500,  // minimum demand base: fewer residents in the catchment means no score
  fallbackRef: 0.5,   // used only if no cell has enough data to compute the reference ratio
  // Per-category catchment radius in meters
  categories: [
    { id: "sari", label: "Sari-sari store", radius: 300 },
    { id: "eatery", label: "Eatery", radius: 1000 },
    { id: "laundry", label: "Laundry", radius: 2000 }
  ],
  // How much a business of one category counts as competition for another (same 1.0, related 0.5, unrelated 0)
  similarity: {
    sari: { sari: 1, eatery: 0.5, laundry: 0 },
    eatery: { sari: 0.5, eatery: 1, laundry: 0 },
    laundry: { sari: 0, eatery: 0, laundry: 1 }
  },
  classes: [
    { max: 25, key: "green", label: "Lower" },
    { max: 50, key: "yellow", label: "Moderate" },
    { max: 75, key: "orange", label: "High" },
    { max: 100, key: "red", label: "Very high" }
  ]
};

const categoryOf = id => CONFIG.categories.find(c => c.id === id);
const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
// Distance decay: full weight at the center, zero at the edge of the catchment
const kernel = u => (u < 1 ? 1 - u : 0);

// R = weighted competitors per 1,000 residents
function computeRatio(cp, residents) { return cp / (residents / 1000); }
// S = 100 x R / (R + R_ref), always between 0 and 100
function computeScore(ratio, ref) { return (100 * ratio) / (ratio + ref); }
function classify(score) {
  return CONFIG.classes.find(c => score < c.max) || CONFIG.classes[CONFIG.classes.length - 1];
}

// Competitive pressure CP = sum of similarity x record confidence x distance weight, and residents, inside the catchment
function gather(cell, catId, ctx) {
  const r = categoryOf(catId).radius;
  let cp = 0, count = 0, residents = 0;
  const nearby = [];
  for (const b of ctx.businesses) {
    const s = CONFIG.similarity[catId][b.category] || 0;
    if (!s) continue;
    const d = distance(cell.cx, cell.cy, b.x, b.y);
    if (d >= r) continue;
    cp += s * b.q * kernel(d / r);
    count++;
    nearby.push({ b, s });
  }
  for (const p of ctx.people) {
    if (distance(cell.cx, cell.cy, p.x, p.y) < r) residents += p.residents;
  }
  return { cp, count, residents, nearby };
}

// Apply the gate checks first. Only cells that pass get a ratio.
function measure(cell, catId, ctx) {
  const g = gather(cell, catId, ctx);
  const base = { competitors: g.count, cp: g.cp, residents: g.residents, completeness: cell.completeness };
  if (cell.completeness < CONFIG.gate) return { ...base, status: "no-score", reason: "incomplete" };
  if (g.residents < CONFIG.minResidents) return { ...base, status: "no-score", reason: "small-demand-base" };
  return { ...base, status: "eligible", ratio: computeRatio(g.cp, g.residents) };
}

// R_ref: the median ratio across cells that have enough data (per category)
function buildContext(cells, businesses, people) {
  const ctx = { cells, businesses, people, refs: {} };
  for (const cat of CONFIG.categories) {
    const ratios = cells.map(c => measure(c, cat.id, ctx)).filter(m => m.status === "eligible").map(m => m.ratio).sort((a, b) => a - b);
    const n = ratios.length;
    ctx.refs[cat.id] = n ? (n % 2 ? ratios[(n - 1) / 2] : (ratios[n / 2 - 1] + ratios[n / 2]) / 2) : CONFIG.fallbackRef;
  }
  return ctx;
}

function assess(cell, catId, ctx) {
  const m = measure(cell, catId, ctx);
  if (m.status === "no-score") return m;
  const ref = ctx.refs[catId] != null ? ctx.refs[catId] : CONFIG.fallbackRef;
  const score = computeScore(m.ratio, ref);
  return { ...m, status: "scored", ref, score, cls: classify(score), confidence: cell.completeness < CONFIG.confident ? "low" : "normal" };
}

if (typeof module !== "undefined") module.exports = { CONFIG, categoryOf, kernel, computeRatio, computeScore, classify, gather, measure, buildContext, assess };