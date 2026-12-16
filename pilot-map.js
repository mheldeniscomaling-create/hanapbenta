// Pilot map: the team's real field count on a real map (Leaflet).
// This page shows COUNTS, not saturation scores. Scores need resident estimates, which are not added yet.
const P = GEO.P;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = id => document.getElementById(id);
const included = POINTS.filter(p => p.include && p.cat === "sari-sari"); // what the counts use
const zoneName = { square: "inside the square", margin: "in the 300 m margin", beyond: "beyond the margin" };
let view = "near", selectedId = null, osmPts = null, exportInfo = "";

// ---------- Map and base layers ----------
const map = L.map("pmap", { maxZoom: 20 });
const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 20, maxNativeZoom: 19, attribution: "&copy; OpenStreetMap contributors" });
const key = typeof ESRI_API_KEY === "string" ? ESRI_API_KEY.trim() : "";
const imagery = key ? L.tileLayer("https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=" + encodeURIComponent(key),
  { maxZoom: 20, maxNativeZoom: 18, attribution: "Esri, Maxar, Earthstar Geographics, and the GIS User Community" }) : null;
street.addTo(map);
const m = GEO.margin;
map.fitBounds([[m.south, m.west], [m.north, m.east]], { padding: [12, 12] });

document.querySelectorAll("[data-base]").forEach(b => b.addEventListener("click", () => {
  const want = b.dataset.base;
  if (want === "imagery" && !imagery) {
    $("base-note").textContent = "Imagery needs a free Esri API key. Open map-config.js and follow the three steps in it, then push again. The street map stays on for now.";
    return;
  }
  $("base-note").textContent = "";
  if (want === "imagery") { map.removeLayer(street); imagery.addTo(map); imagery.bringToBack(); } else if (imagery) { map.removeLayer(imagery); street.addTo(map); street.bringToBack(); }
  document.querySelectorAll("[data-base]").forEach(x => x.setAttribute("aria-pressed", x === b));
}));

// ---------- The square, the margin, and the hexagons ----------
const areaLayer = L.layerGroup([
  L.rectangle([[P.bbox.south, P.bbox.west], [P.bbox.north, P.bbox.east]], { color: "#fff", weight: 2.5, fill: false }),
  L.rectangle([[m.south, m.west], [m.north, m.east]], { color: "#fff", weight: 1.5, dashArray: "8 8", fill: false })
]).addTo(map);
const hexLayer = L.layerGroup().addTo(map);
const pointLayer = L.layerGroup().addTo(map);
const exportLayer = L.layerGroup();
const catchLayer = L.layerGroup().addTo(map);

const counts = GEO.countCells(included);
const valueOf = h => (view === "cell" ? h.inCell : h.near);
function ramp(t) {
  const stops = [[186, 230, 253], [99, 102, 241], [217, 70, 239]];
  const k = t <= 0.5 ? 0 : 1, u = t <= 0.5 ? t * 2 : (t - 0.5) * 2, a = stops[k], b = stops[k + 1];
  return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",") + ")";
}
function drawHexes() {
  hexLayer.clearLayers();
  const max = Math.max(1, ...GEO.hexes.map(valueOf));
  const op = Number($("opacity").value);
  $("ramp-max").textContent = view === "off" ? "" : max;
  $("ramp-label").textContent = view === "cell" ? "stores inside the cell" : view === "near" ? "stores within 300 m of the cell center" : "";
  GEO.hexes.forEach(h => {
    const v = valueOf(h), sel = h.id === selectedId;
    const poly = L.polygon(h.corners, {
      color: sel ? "#fff" : "rgba(255,255,255,.75)", weight: sel ? 3.5 : 1,
      fillColor: v ? ramp(v / max) : "#fff", fillOpacity: view === "off" ? 0 : v ? op : Math.min(0.1, op)
    });
    if (view !== "off") poly.bindTooltip(String(v), { permanent: true, direction: "center", className: "hex-label" });
    poly.on("click", () => selectCell(h.id));
    poly.addTo(hexLayer);
  });
}

// ---------- Store markers ----------
function styleFor(p) {
  if (p.cat === "chain") return { radius: 6, color: "#9CA3AF", weight: 2, fillColor: "#fff", fillOpacity: 0.25 };
  if (p.cat === "eatery") return { radius: 7, color: "#062B5E", weight: 2, fillColor: "#FFD93D", fillOpacity: 1 };
  if (p.src === "osm") return { radius: 7, color: "#062B5E", weight: 2, fillColor: "#BAE6FD", fillOpacity: 1 };
  return { radius: 6, color: "#062B5E", weight: 2, fillColor: "#fff", fillOpacity: 1 };
}
POINTS.forEach(p => {
  const z = GEO.zoneOf(p.lat, p.lon);
  const label = p.cat === "eatery" ? "Eatery" : p.cat === "chain" ? "Chain (left out of the count)" : "Sari-sari store";
  L.circleMarker([p.lat, p.lon], styleFor(p)).addTo(pointLayer).bindPopup(
    "<strong>" + esc(p.name || p.id) + "</strong><br>" + label + "<br>Source: " + (p.src === "osm" ? "OpenStreetMap, checked on the ground" : "field count") +
    "<br>Location: " + zoneName[z] + (p.alsoEatery ? "<br>Also an eatery." : "") + (p.note && p.src === "surveyed" ? "<br>" + esc(p.note) : "") + "<br><small>" + esc(p.id) + "</small>");
});

// ---------- Selecting a cell ----------
function selectCell(id) {
  selectedId = selectedId === id ? null : id;
  catchLayer.clearLayers();
  const h = GEO.hexes.find(x => x.id === selectedId);
  if (h) L.circle([h.center.lat, h.center.lon], { radius: P.catchment, color: "#E0F2FE", weight: 2, dashArray: "6 6", fillColor: "#E0F2FE", fillOpacity: 0.08, interactive: false }).addTo(catchLayer);
  drawHexes(); renderPanel();
}

// ---------- OSM export (optional comparison) ----------
function centroid(geom) {
  const pts = []; (function walk(c) { if (typeof c[0] === "number") pts.push(c); else c.forEach(walk); })(geom.coordinates || []);
  if (!pts.length) return null;
  const lons = pts.map(q => q[0]), lats = pts.map(q => q[1]);
  return { lon: (Math.min(...lons) + Math.max(...lons)) / 2, lat: (Math.min(...lats) + Math.max(...lats)) / 2 };
}
function setExport(json, label) {
  osmPts = (json.features || []).map(f => {
    if (!f.geometry) return null;
    const c = f.geometry.type === "Point" ? { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] } : centroid(f.geometry);
    if (!c) return null;
    const pr = f.properties || {}, name = pr.name || "";
    return { id: pr["@id"] || f.id || "", lat: c.lat, lon: c.lon, name, chain: CHAIN_NAMES.some(n => name.toLowerCase().includes(n)) };
  }).filter(Boolean);
  exportInfo = label;
  exportLayer.clearLayers();
  osmPts.forEach(o => L.circleMarker([o.lat, o.lon], { radius: 9, color: "#FB923C", weight: 2.5, dashArray: "3 3", fill: false }).addTo(exportLayer)
    .bindPopup("<strong>" + esc(o.name || "Unnamed") + "</strong><br>OpenStreetMap export point" + (o.chain ? "<br>Chain (left out)" : "") + "<br><small>" + esc(o.id) + "</small>"));
  $("l-osm").disabled = false; $("l-osm").checked = true; exportLayer.addTo(map);
  renderPanel();
}
function compare(zone) {
  const foot = included.filter(p => GEO.zoneOf(p.lat, p.lon) === zone);
  const osm = osmPts.filter(o => !o.chain && GEO.zoneOf(o.lat, o.lon) === zone);
  const matched = foot.filter(p => osmPts.some(o => !o.chain && GEO.meters(p, o) <= P.osmMatchRadius)).length;
  return { foot: foot.length, osm: osm.length, matched, missing: foot.length - matched };
}
async function loadExport() {
  try {
    const r = await fetch("pilot/export.geojson");
    if (!r.ok) throw new Error("not found");
    setExport(await r.json(), "pilot/export.geojson");
  } catch (e) { renderPanel(); }
}

// ---------- Side panel ----------
function fig(label, value, wide) { return '<div class="fig' + (wide ? " wide" : "") + '"><dt>' + label + "</dt><dd>" + value + "</dd></div>"; }
function renderPanel() {
  const zc = z => included.filter(p => GEO.zoneOf(p.lat, p.lon) === z).length;
  const eat = POINTS.filter(p => p.cat === "eatery").length, chain = POINTS.filter(p => p.cat === "chain").length;
  let html = "<h2>What the field count found</h2><p class=\"sub\">" + esc(P.name) + ". Sari-sari stores, counted on foot.</p>" +
    '<dl class="figs">' + fig("Sari-sari stores counted", included.length) + fig("Inside the 500 m square", zc("square")) +
    fig("In the 300 m margin", zc("margin")) + fig("Beyond the margin (not used)", zc("beyond")) + "</dl>" +
    '<p class="meta">Also marked: ' + eat + " eatery, " + chain + " chain left out. " + (zc("square") - counts.covered) + " store(s) inside the square sit in the thin strip between the edge cells and the square border, so no cell holds them.</p>";

  html += "<h2 class=\"sec\">Compared with OpenStreetMap</h2>";
  if (osmPts) {
    const a = compare("square"), b = compare("margin");
    const pct = (x, t) => (t ? Math.round((x / t) * 100) + "%" : "n/a");
    html += '<table class="cmp"><tr><th>Area</th><th>Counted on foot</th><th>OSM lists</th><th>Found in OSM</th><th>Missing from OSM</th></tr>' +
      "<tr><td>500 m square</td><td>" + a.foot + "</td><td>" + a.osm + "</td><td>" + a.matched + "</td><td>" + a.missing + " (" + pct(a.missing, a.foot) + ")</td></tr>" +
      "<tr><td>300 m margin</td><td>" + b.foot + "</td><td>" + b.osm + "</td><td>" + b.matched + "</td><td>" + b.missing + " (" + pct(b.missing, b.foot) + ")</td></tr></table>" +
      '<p class="meta">Source: ' + esc(exportInfo) + ". A store found on foot counts as found in OSM if an OSM store (not a chain) is within " + P.osmMatchRadius + " m of it. Both OSM store counts leave chains out.</p>";
  } else {
    html += '<p class="meta">Load your OpenStreetMap export to compare it with the field count. Put it in the repo as <code>pilot/export.geojson</code> and it loads by itself. Or choose the file here (it stays in your browser):</p>' +
      '<div class="picker"><input type="file" id="osmfile" accept=".geojson,.json,application/geo+json,application/json"></div>';
  }

  const h = GEO.hexes.find(x => x.id === selectedId);
  html += "<h2 class=\"sec\">Selected cell</h2>";
  if (h) {
    const near = h.nearIds.slice().sort((x, y) => x.d - y.d);
    html += '<p class="sub">' + h.id + ". Tap the cell again to clear.</p><dl class=\"figs\">" + fig("Stores inside the cell", h.inCell) + fig("Within " + P.catchment + " m of the center", h.near) + "</dl>" +
      (near.length ? '<p class="meta">Nearest: ' + near.slice(0, 8).map(n => esc(n.id) + " (" + Math.round(n.d) + " m)").join(", ") + (near.length > 8 ? ", and " + (near.length - 8) + " more." : ".") + "</p>" : "") +
      '<p class="caveat">This is a count of stores our team found, not a score. A score also needs an estimate of the residents around the cell.</p>';
  } else {
    html += '<p class="empty">Tap a hexagon to see its count and its 300 m circle.</p>';
  }

  html += '<h2 class="sec">Read this first</h2><ul class="notes">' +
    "<li>These are <strong>counts, not scores</strong>. A saturation score needs resident estimates (barangay population), which are not added yet.</li>" +
    "<li>The 300 m margin is surveyed so cells near the edge still have a full 300 m circle.</li>" +
    "<li>This is a field count by our team in one small area. It can miss stores, and it is not a census.</li>" +
    "<li>Imagery and map data credits stay on the map. Street map data is &copy; OpenStreetMap contributors.</li></ul>";
  $("panel").innerHTML = html;
  const f = $("osmfile");
  if (f) f.addEventListener("change", () => {
    const file = f.files[0]; if (!file) return;
    file.text().then(t => { try { setExport(JSON.parse(t), file.name); } catch (e) { alert("That file could not be read as GeoJSON."); } });
  });
}

// ---------- Controls ----------
$("view").addEventListener("change", e => { view = e.target.value; drawHexes(); });
$("opacity").addEventListener("input", drawHexes);
$("l-points").addEventListener("change", e => (e.target.checked ? pointLayer.addTo(map) : map.removeLayer(pointLayer)));
$("l-osm").addEventListener("change", e => (e.target.checked ? exportLayer.addTo(map) : map.removeLayer(exportLayer)));
$("l-area").addEventListener("change", e => (e.target.checked ? areaLayer.addTo(map) : map.removeLayer(areaLayer)));
drawHexes(); renderPanel(); loadExport();
