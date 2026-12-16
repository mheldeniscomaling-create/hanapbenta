// Pilot map: tap a place to see hexagons around it, with the stores inside them as dots.
const $ = id => document.getElementById(id);
const COLORS = { green: "#22E58B", yellow: "#FFD93D", orange: "#FF8A3D", red: "#FF4D6A" };
let tapped = null, selected = 0, cells = [];

let category = "sari";

const map = L.map("pmap", { maxZoom: 20, zoomControl: false });
L.control.zoom({ position: "bottomright" }).addTo(map);
const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 20, maxNativeZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
const key = typeof ESRI_API_KEY === "string" ? ESRI_API_KEY.trim() : "";
const imagery = key ? L.tileLayer("https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=" + encodeURIComponent(key),
  { maxZoom: 20, maxNativeZoom: 18, attribution: "Esri, Maxar, Earthstar Geographics, and the GIS User Community" }) : null;
map.setView([GEO.P.center.lat, GEO.P.center.lon], 16);
const layer = L.layerGroup().addTo(map);

document.querySelectorAll("[data-base]").forEach(b => b.addEventListener("click", () => {
  const want = b.dataset.base;
  if (want === "imagery" && !imagery) { $("base-note").textContent = "Imagery is not set up yet (see map-config.js)."; return; }
  $("base-note").textContent = "";
  if (imagery) { map.removeLayer(want === "imagery" ? street : imagery); (want === "imagery" ? imagery : street).addTo(map); }
  document.querySelectorAll("[data-base]").forEach(x => x.setAttribute("aria-pressed", x === b));
}));

const storesIn = h => POINTS.filter(p => { const t = GEO.toXY(p.lat, p.lon); return p.include && p.cat !== "chain" && GEO.inHex(t.x - h.cx, t.y - h.cy); });

function draw() {
  layer.clearLayers();
  cells.forEach((h, i) => {
    const r = PILOTSCORE.assessAt(h, category), ok = r.status === "scored";
    L.polygon(h.corners, {
      color: "#062B5E", weight: i === selected ? 4 : 1,
      dashArray: ok && r.confidence === "low" ? "6 5" : null,
      fillColor: ok ? COLORS[r.cls.key] : "url(#hatch)", fillOpacity: ok ? 0.55 : 0.75,
      bubblingMouseEvents: false
    }).on("click", () => { selected = i; draw(); }).addTo(layer);
  });
  if (category === "sari") cells.forEach(h => storesIn(h).forEach(p =>
    L.circleMarker([p.lat, p.lon], { radius: 6, color: "#062B5E", weight: 2, fillColor: p.cat === "eatery" ? "#FFD93D" : "#fff", fillOpacity: 1, bubblingMouseEvents: false })
      .bindPopup((p.cat === "eatery" ? "Eatery " : "Sari-sari store ") + p.id).addTo(layer)));
  panel();
}

function details(r, cat) {
  const cover = Math.round(r.completeness * 100) + "%";
  if (r.status !== "scored") {
    const why = cat !== "sari" ? "We have not surveyed this business type yet."
      : r.reason === "small-demand-base" ? "Too few estimated residents nearby."
      : "Our field count covers only " + cover + " of the area around this cell.";
    return "<h2>Not enough data to judge</h2><p>" + why + "</p>";
  }
  return "<h2>" + r.cls.label + " competitive pressure</h2><p><strong>Score " + Math.round(r.score) + " of 100</strong> (provisional)" + (r.confidence === "low" ? ". Low confidence." : "") + "</p>" +
    "<details><summary>How was this calculated?</summary><ul class=\"notes\">" +
    "<li>Weighted competitors within " + categoryOf(cat).radius + " m: " + r.cp.toFixed(2) + " (some may be outside the hexagons shown)</li>" +
    "<li>Residents (estimated): " + r.residents.toLocaleString() + "</li>" +
    "<li>Per 1,000 residents: " + r.ratio.toFixed(2) + " (reference " + r.ref.toFixed(2) + ", the median of the pilot square)</li>" +
    "<li>Survey coverage: " + cover + "</li></ul>" +
    "<p class=\"caveat\">Residents assume " + PILOTSCORE.SET.population.toLocaleString() + " people (PSA 2024) spread evenly over " + PILOTSCORE.SET.areaKm2 + " km\u00b2. That area is not yet verified.</p></details>";
}

function panel() {
  const cat = category;
  if (!cells.length) { $("panel").innerHTML = '<p class="empty">Tap a place on the map to see its scores.</p>'; return; }
  const all = cells.map(h => PILOTSCORE.assessAt(h, cat));
  const rows = all.map((r, i) => {
    const ok = r.status === "scored";
    return "<tr data-i=\"" + i + "\"" + (i === selected ? " class=\"on\"" : "") + "><td><button type=\"button\">" + (i + 1) + "</button></td><td>" +
      (ok ? Math.round(r.score) : "-") + "</td><td>" + (ok ? r.cls.label : "Not enough data") + "</td><td>" + (cat === "sari" ? storesIn(cells[i]).filter(p => p.cat === "sari-sari").length : "-") + "</td></tr>";
  }).join("");
  $("panel").innerHTML = details(all[selected], cat) +
    '<table class="scores"><thead><tr><th>Cell</th><th>Score</th><th>Level</th><th>Stores inside</th></tr></thead><tbody>' + rows + "</tbody></table>";
  document.querySelectorAll(".scores tbody tr").forEach(tr => tr.addEventListener("click", () => { selected = Number(tr.dataset.i); draw(); }));
}

function show() {
  cells = tapped ? PILOTSCORE.around(tapped.lat, tapped.lng) : [];
  selected = 0;
  draw();
}
map.on("click", e => { tapped = e.latlng; show(); });
document.querySelectorAll("[data-cat]").forEach(b => b.addEventListener("click", () => {
  category = b.dataset.cat;
  document.querySelectorAll("[data-cat]").forEach(x => x.setAttribute("aria-pressed", x === b));
  draw();
}));
$("clear").addEventListener("click", () => { tapped = null; $("q").value = ""; $("base-note").textContent = ""; show(); });
// Place search uses OpenStreetMap's Nominatim: one request per submit, limited to the Iligan area.
$("search").addEventListener("submit", async e => {
  e.preventDefault();
  const q = $("q").value.trim();
  if (!q) return;
  $("base-note").textContent = "Searching...";
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&viewbox=124.20,8.29,124.30,8.18&bounded=1&q=" + encodeURIComponent(q));
    if (!r.ok) throw new Error(r.status);
    const [hit] = await r.json();
    if (!hit) { $("base-note").textContent = "No place found. Try another name, or tap the map."; return; }
    tapped = { lat: Number(hit.lat), lng: Number(hit.lon) };
    map.setView([tapped.lat, tapped.lng], 17);
    $("base-note").textContent = "";
    show();
  } catch (err) { $("base-note").textContent = "Search is unavailable right now. Tap the map instead."; }
});
panel();
