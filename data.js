// SAMPLE DATA ONLY. Not real businesses or measurements.
const CATEGORIES = [
  { id: "sari", label: "Sari-sari store", radius: 300, scale: 1 },
  { id: "eatery", label: "Eatery", radius: 1000, scale: 2.5 },
  { id: "laundry", label: "Laundry", radius: 2000, scale: 5 }
];
const SAMPLE_REF_RATIO = 0.5; // sample reference ratio (competitors per 1,000 residents)

function seeded(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 10 x 10 cells. Per category: sample score, competitors, residents, ratio. Cell-level completeness (0 to 1).
const SAMPLE_CELLS = (() => {
  const rnd = seeded(2026);
  const cells = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const edge = Math.min(r, c, 9 - r, 9 - c);
      let completeness = 0.48 + edge * 0.18 + (rnd() - 0.5) * 0.2;
      if (r < 3 && c > 6) completeness -= 0.25;
      completeness = Math.max(0.15, Math.min(0.97, completeness));
      const baseResidents = 1500 + rnd() * 2500;
      const data = {};
      CATEGORIES.forEach((cat, i) => {
        const wave = Math.sin((r + i * 2) * 0.7) * Math.cos((c - i) * 0.6);
        const target = Math.max(3, Math.min(97, Math.round(50 + 38 * wave + (rnd() - 0.5) * 14)));
        const residents = Math.round((baseResidents * cat.scale) / 100) * 100;
        const targetRatio = (SAMPLE_REF_RATIO * target) / (100 - target);
        const competitors = Math.max(1, Math.round((targetRatio * residents) / 1000));
        const ratio = +(competitors / (residents / 1000)).toFixed(2); // real ratio from the counts
        const score = Math.round((100 * ratio) / (ratio + SAMPLE_REF_RATIO)); // same formula as the pitch
        data[cat.id] = { score, residents, ratio, competitors };
      });
      cells.push({ id: String.fromCharCode(65 + r) + (c + 1), row: r, col: c, completeness: +completeness.toFixed(2), data });
    }
  }
  return cells;
})();