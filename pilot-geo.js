// Map geometry for the pilot area: meters <-> latitude/longitude, the 500 m square, its 300 m margin,
// the hexagon grid, and counting. Pure functions, no map library needed (so it can be tested in Node).
const GEO = (function () {
  const P = typeof PILOT !== "undefined" ? PILOT : require("./pilot-data.js").PILOT;
  const phi = (P.center.lat * Math.PI) / 180;
  const mLat = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi); // meters per degree of latitude
  const mLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);               // meters per degree of longitude
  const toXY = (lat, lon) => ({ x: (lon - P.center.lon) * mLon, y: (lat - P.center.lat) * mLat }); // meters east/north of the center
  const toLatLon = (x, y) => ({ lat: P.center.lat + y / mLat, lon: P.center.lon + x / mLon });
  const dM = P.margin / mLat, dMx = P.margin / mLon;
  const margin = { south: P.bbox.south - dM, north: P.bbox.north + dM, west: P.bbox.west - dMx, east: P.bbox.east + dMx };
  const within = (b, lat, lon) => lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east;
  const zoneOf = (lat, lon) => (within(P.bbox, lat, lon) ? "square" : within(margin, lat, lon) ? "margin" : "beyond");
  const halfW = ((P.bbox.east - P.bbox.west) / 2) * mLon, halfH = ((P.bbox.north - P.bbox.south) / 2) * mLat;

  // Flat-top hexagons with side P.hexSide, centered on the square. Keep cells whose center is inside the square.
  const s = P.hexSide, dx = 1.5 * s, dy = Math.sqrt(3) * s;
  const hexes = [];
  for (let i = -8; i <= 8; i++) {
    for (let j = -8; j <= 8; j++) {
      const cx = i * dx, cy = j * dy + (Math.abs(i) % 2 ? dy / 2 : 0);
      if (Math.abs(cx) <= halfW && Math.abs(cy) <= halfH) hexes.push({ cx, cy });
    }
  }
  hexes.sort((a, b) => b.cy - a.cy || a.cx - b.cx); // north to south, west to east
  hexes.forEach((h, k) => {
    h.id = "H" + String(k + 1).padStart(2, "0");
    h.center = toLatLon(h.cx, h.cy);
    h.corners = [0, 1, 2, 3, 4, 5].map(n => { const a = (Math.PI / 180) * 60 * n; const c = toLatLon(h.cx + s * Math.cos(a), h.cy + s * Math.sin(a)); return [c.lat, c.lon]; });
  });
  // Is a point (offset from a hexagon center, in meters) inside that flat-top hexagon?
  const inHex = (ox, oy) => Math.abs(oy) <= (Math.sqrt(3) / 2) * s && (Math.sqrt(3) / 2) * Math.abs(ox) + 0.5 * Math.abs(oy) <= (Math.sqrt(3) / 2) * s;
  const meters = (a, b) => { const p = toXY(a.lat, a.lon), q = toXY(b.lat, b.lon); return Math.hypot(p.x - q.x, p.y - q.y); };

  // Count stores per cell: in the cell, and within the catchment radius of the cell center.
  function countCells(points) {
    hexes.forEach(h => { h.inCell = 0; h.near = 0; h.nearIds = []; });
    let covered = 0;
    points.forEach(p => {
      const xy = toXY(p.lat, p.lon); let hit = false;
      hexes.forEach(h => {
        const ox = xy.x - h.cx, oy = xy.y - h.cy;
        if (inHex(ox, oy)) { h.inCell++; hit = true; }
        const d = Math.hypot(ox, oy);
        if (d < P.catchment) { h.near++; h.nearIds.push({ id: p.id, d }); }
      });
      if (hit) covered++;
    });
    return { covered };
  }
  return { P, margin, mLat, mLon, toXY, toLatLon, zoneOf, hexes, inHex, meters, countCells };
})();
if (typeof module !== "undefined") module.exports = GEO;
