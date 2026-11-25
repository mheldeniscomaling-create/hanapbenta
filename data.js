// SAMPLE DATA ONLY. Not real businesses, people or measurements.
// Raw inputs only: sample businesses and residents as points (meters), and data completeness per hexagon.
// Scores are NOT stored here. They are computed in score.js.
// A made-up neighborhood about 4 km wide, covered by pointy-top hexagons.
const AREA = { cols: 10, rows: 10, hexW: 380 }; // hexW = distance between neighboring hexagon centers (m)
AREA.hexSize = AREA.hexW / Math.sqrt(3);                                  // center-to-corner distance (m)
AREA.width = (AREA.cols + 0.5) * AREA.hexW;                               // m
AREA.height = (AREA.rows - 1) * 1.5 * AREA.hexSize + 2 * AREA.hexSize;    // m

function seeded(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = seeded(2026);

// Hexagon cells. Completeness is lower near the edges (less surveyed) and in one corner patch.
const SAMPLE_CELLS = [];
for (let r = 0; r < AREA.rows; r++) {
  for (let c = 0; c < AREA.cols; c++) {
    const edge = Math.min(r, c, AREA.rows - 1 - r, AREA.cols - 1 - c);
    let completeness = 0.48 + edge * 0.18 + (rnd() - 0.5) * 0.2;
    if (r < 3 && c > 6) completeness -= 0.25;
    completeness = Math.max(0.15, Math.min(0.97, completeness));
    SAMPLE_CELLS.push({
      id: String.fromCharCode(65 + r) + (c + 1), row: r, col: c,
      cx: (c + 0.5 + (r % 2 ? 0.5 : 0)) * AREA.hexW,
      cy: AREA.hexSize + r * 1.5 * AREA.hexSize,
      completeness: +completeness.toFixed(2)
    });
  }
}
const nearestCell = (x, y) => {
  let best = null, bd = Infinity;
  for (const c of SAMPLE_CELLS) { const d = (c.cx - x) ** 2 + (c.cy - y) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
};

// Residents: sample points every 200 m. Very few in the bottom-left corner.
const SAMPLE_PEOPLE = [];
for (let x = 100; x < AREA.width; x += 200) {
  for (let y = 100; y < AREA.height; y += 200) {
    const k = nearestCell(x, y);
    const quiet = k.row >= 7 && k.col <= 2;
    const dc = Math.hypot(x - AREA.width / 2, y - AREA.height / 2);
    const density = 0.7 + 0.8 * Math.exp(-(dc * dc) / (2 * 1400 * 1400));
    SAMPLE_PEOPLE.push({ x, y, residents: quiet ? 3 : Math.round((150 + rnd() * 250) * density) });
  }
}

// Businesses: clustered points. Poorly surveyed cells list fewer businesses (undercounting).
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const SAMPLE_BUSINESSES = [];
[["sari", 170, 900], ["eatery", 110, 800], ["laundry", 60, 1000]].forEach(([category, tries, spread]) => {
  const hubs = Array.from({ length: 4 }, () => ({ x: AREA.width * (0.15 + rnd() * 0.7), y: AREA.height * (0.15 + rnd() * 0.7) }));
  for (let n = 0; n < tries; n++) {
    const h = hubs[Math.floor(rnd() * hubs.length)];
    const x = h.x + gauss() * spread, y = h.y + gauss() * spread;
    if (x < 0 || y < 0 || x >= AREA.width || y >= AREA.height) continue;
    if (rnd() > 0.2 + 0.8 * nearestCell(x, y).completeness) continue;
    SAMPLE_BUSINESSES.push({ id: "B" + String(SAMPLE_BUSINESSES.length + 1).padStart(3, "0"), category, x: Math.round(x), y: Math.round(y), q: +(0.6 + rnd() * 0.4).toFixed(2), provenance: "sample" });
  }
});