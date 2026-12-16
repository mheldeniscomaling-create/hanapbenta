// Pilot scoring: applies the rules in score.js to the real field count.
const PILOTSCORE = (function () {
  const node = typeof require !== "undefined";
  const S = node ? require("./score.js") : { CONFIG, categoryOf, measure, assess };
  const G = node ? require("./pilot-geo.js") : GEO;
  const pts = node ? require("./pilot-data.js").POINTS : POINTS;

  const SET = {
    population: 3722,  // San Miguel, PSA 2024 census
    areaKm2: 1.0,      // ASSUMED, not verified. Replace with the official barangay land area.
    walked: { north: 300, south: 300, east: 300, west: 300 }, // meters walked outside the square. Use 0 for a side you did not walk.
    showWithin: 200    // meters around the tapped place where hexagons appear
  };
  const density = SET.population / SET.areaKm2;
  const a = G.toXY(G.P.bbox.south, G.P.bbox.west), b = G.toXY(G.P.bbox.north, G.P.bbox.east), w = SET.walked;
  const box = { x0: a.x - w.west, x1: b.x + w.east, y0: a.y - w.south, y1: b.y + w.north };
  const stores = pts.filter(p => p.include && p.cat !== "chain")
    .map(p => ({ ...G.toXY(p.lat, p.lon), category: p.cat === "eatery" ? "eatery" : "sari", q: 1 }));

  // Share of the catchment circle that lies inside the walked area. Only sari-sari stores were surveyed.
  function coverage(x, y, cat) {
    if (cat !== "sari") return 0;
    const r = S.categoryOf(cat).radius;
    let inside = 0, total = 0;
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
      if (i * i + j * j > 100) continue;
      const px = x + (i / 10) * r, py = y + (j / 10) * r;
      total++;
      if (px >= box.x0 && px <= box.x1 && py >= box.y0 && py <= box.y1) inside++;
    }
    return inside / total;
  }
  function inputs(h, cat) {
    const r = S.categoryOf(cat).radius;
    const cell = { cx: h.cx, cy: h.cy, completeness: coverage(h.cx, h.cy, cat) };
    const residents = Math.round(density * Math.PI * (r / 1000) ** 2);
    return { cell, ctx: { businesses: stores, people: [{ x: h.cx, y: h.cy, residents }], refs: {} } };
  }
  // Reference ratio: the median over the 39 cells of the pilot square.
  const ratios = G.hexes.map(h => { const i = inputs(h, "sari"); return S.measure(i.cell, "sari", i.ctx); })
    .filter(m => m.status === "eligible").map(m => m.ratio).sort((x, y) => x - y);
  const n = ratios.length;
  const ref = !n ? S.CONFIG.fallbackRef : n % 2 ? ratios[(n - 1) / 2] : (ratios[n / 2 - 1] + ratios[n / 2]) / 2;

  function assessAt(h, cat) {
    const i = inputs(h, cat);
    if (cat === "sari") i.ctx.refs.sari = ref;
    return S.assess(i.cell, cat, i.ctx);
  }
  // Hexagons around a tapped place, on the same grid as the 39 pilot cells.
  function around(lat, lon) {
    const t = G.toXY(lat, lon), s = G.P.hexSide, dx = 1.5 * s, dy = Math.sqrt(3) * s, out = [];
    const i0 = Math.round(t.x / dx), j0 = Math.round(t.y / dy);
    for (let i = i0 - 4; i <= i0 + 4; i++) for (let j = j0 - 4; j <= j0 + 4; j++) {
      const cx = i * dx, cy = j * dy + (Math.abs(i) % 2 ? dy / 2 : 0), d = Math.hypot(cx - t.x, cy - t.y);
      if (d > SET.showWithin) continue;
      const corners = [0, 1, 2, 3, 4, 5].map(k => { const c = G.toLatLon(cx + s * Math.cos(k * Math.PI / 3), cy + s * Math.sin(k * Math.PI / 3)); return [c.lat, c.lon]; });
      out.push({ cx, cy, d, corners, center: G.toLatLon(cx, cy) });
    }
    return out.sort((p, q) => p.d - q.d);
  }
  return { SET, ref, assessAt, around };
})();
if (typeof module !== "undefined") module.exports = PILOTSCORE;
