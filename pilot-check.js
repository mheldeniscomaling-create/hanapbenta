// Run with: node pilot-check.js
// Checks the pilot data and geometry: hexagon count, the team's zone labels, and the counts.
const assert = require("assert");
const GEO = require("./pilot-geo.js");
const { POINTS } = require("./pilot-data.js");
assert.strictEqual(GEO.hexes.length, 39, "expected 39 hexagon cells");
let bad = 0;
POINTS.forEach(p => { const z = GEO.zoneOf(p.lat, p.lon); if (z !== p.teamZone) { bad++; console.log("zone label differs:", p.id, "computed", z, "team label", p.teamZone); } });
const inc = POINTS.filter(p => p.include && p.cat === "sari-sari");
const by = z => inc.filter(p => GEO.zoneOf(p.lat, p.lon) === z).length;
const res = GEO.countCells(inc);
console.log("rows:", POINTS.length, "| sari-sari counted:", inc.length, "| inside square:", by("square"), "| margin:", by("margin"), "| beyond margin:", by("beyond"));
console.log("in a hexagon:", res.covered, "| inside the square but between cells:", by("square") - res.covered);
console.log("cells:", GEO.hexes.length, "| max in a cell:", Math.max(...GEO.hexes.map(h => h.inCell)), "| max within 300 m:", Math.max(...GEO.hexes.map(h => h.near)), "| cells with 0 in the cell:", GEO.hexes.filter(h => !h.inCell).length);
console.log(bad ? bad + " zone label(s) differ" : "All zone labels match the coordinates.");
