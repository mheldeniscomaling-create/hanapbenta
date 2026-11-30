// Free Listings mockup. SAMPLE DATA ONLY. Nothing is saved or sent anywhere.
// Stall listings (for rent), a "List your stall" form, and a customer shop finder.
// Listings never change a score or a ranking. Results are ordered by distance only.

// Eight sample stalls, placed in areas with different data completeness (some gray, some low, some normal).
const SAMPLE_STALLS = (() => {
  const sorted = [...SAMPLE_CELLS].sort((a, b) => a.completeness - b.completeness);
  const picks = [0.03, 0.12, 0.30, 0.45, 0.58, 0.70, 0.82, 0.95].map(q => sorted[Math.floor(q * (sorted.length - 1))]);
  const offs = [[60, -80], [-90, 40], [40, 70], [-50, -60], [80, 30], [-70, -40], [30, -90], [-20, 60]];
  const rent = [1800, 2500, 3200, 4500, 2200, 5200, 3800, 6000];
  const size = [6, 8, 10, 12, 9, 15, 12, 20];
  const use = ["sari", "any", "eatery", "any", "laundry", "eatery", "any", "sari"];
  return picks.map((c, i) => ({
    id: "S" + String(i + 1).padStart(2, "0"), name: "Sample stall " + String.fromCharCode(65 + i),
    x: c.cx + offs[i][0], y: c.cy + offs[i][1], size: size[i], rent: rent[i], use: use[i],
    verified: i % 3 === 2, contact: "inquiry", source: "sample"
  }));
})();
const stalls = SAMPLE_STALLS.map(s => ({ ...s })); // demo listings are added here, in memory only

const USE_OPTIONS = [{ id: "any", label: "Any use" }, ...CONFIG.categories];
const useLabel = id => (USE_OPTIONS.find(u => u.id === id) || USE_OPTIONS[0]).label;
const peso = n => "\u20B1" + n.toLocaleString("en-US");
const esc = t => String(t).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const stallLike = s => ({ cx: s.x, cy: s.y, completeness: nearestCell(s.x, s.y).completeness });
const srcLabel = s => (s.source === "sample" ? "sample" : "demo, not saved");
const EMPTY = '<p class="empty">Select a cell on the map to see how its score was estimated.</p>';

let mode = "score";
let view = { type: "list" };
let origin = nearestCell(AREA.width / 2, AREA.height / 2);
let formLoc = null;
let demoCount = 0;
const modesEl = document.getElementById("modes");
const hintEl = document.getElementById("mode-hint");
const HINTS = {
  score: hintEl.textContent,
  stalls: "S pins are sample stalls for rent. Select one to see its area's score and confidence. Listings never change a score.",
  shops: "Tap any hexagon to set where you are. Numbered dots are the nearest shops of the chosen category (sample data)."
};

[["score", "Score map"], ["stalls", "Stalls for rent"], ["shops", "Find shops"]].forEach(([id, label]) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "mode-btn"; b.textContent = label; b.dataset.mode = id;
  b.setAttribute("aria-pressed", id === mode);
  b.addEventListener("click", () => setMode(id));
  modesEl.appendChild(b);
});

function setMode(m) {
  mode = m; view = { type: "list" }; formLoc = null;
  if (m !== "score") { selectedId = null; overlayTarget = null; } else { overlayTarget = undefined; }
  modesEl.querySelectorAll(".mode-btn").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m));
  hintEl.textContent = HINTS[m];
  render(); renderCurrent();
}

function renderCurrent() {
  if (mode === "score") { const c = sel(); if (c) renderPanel(c); else panel.innerHTML = EMPTY; return; }
  if (mode === "shops") return renderShops();
  if (view.type === "list") renderStallList();
  else if (view.type === "stall") renderStall(view.id);
  else if (view.type === "cell") { const c = sel(); if (c) renderCellInStalls(c); else renderStallList(); }
  // the form keeps what the person has typed
}
onCategoryChange = renderCurrent;
afterRender = drawMarkers;

// ---------- Map markers ----------
function drawMarkers() {
  markers.replaceChildren();
  if (mode === "stalls") {
    stalls.forEach(s => {
      const g = svgEl("g", { class: "pin-g", tabindex: 0, role: "button",
        "aria-label": `${s.name}, ${srcLabel(s)}, asking rent ${s.rent ? peso(s.rent) + " per month" : "not given"}` });
      g.appendChild(svgEl("circle", { cx: s.x / UNIT, cy: s.y / UNIT, r: 2.1, class: "pin" + (view.type === "stall" && view.id === s.id ? " on" : "") }));
      const t = svgEl("text", { x: s.x / UNIT, y: s.y / UNIT + 0.85, class: "pin-t" }); t.textContent = "S";
      g.appendChild(t);
      g.addEventListener("click", () => openStall(s.id));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openStall(s.id); } });
      markers.appendChild(g);
    });
    if (formLoc) markers.appendChild(svgEl("circle", { cx: formLoc.x / UNIT, cy: formLoc.y / UNIT, r: 2.3, class: "pin new" }));
  }
  if (mode === "shops") {
    markers.appendChild(svgEl("circle", { cx: origin.cx / UNIT, cy: origin.cy / UNIT, r: 2.6, class: "you" }));
    shopsNear(origin, cat().id, 10).forEach((n, i) => {
      markers.appendChild(svgEl("circle", { cx: n.b.x / UNIT, cy: n.b.y / UNIT, r: 1.7, class: "shop" }));
      const t = svgEl("text", { x: n.b.x / UNIT, y: n.b.y / UNIT + 0.65, class: "shop-t" }); t.textContent = i + 1;
      markers.appendChild(t);
    });
  }
}

// ---------- Click on a hexagon ----------
onCellPick = (cell, e) => {
  if (mode === "score") return defaultPick(cell);
  if (mode === "shops") { origin = cell; render(); renderShops(); return; }
  if (view.type === "form") return setFormLoc(cell, e);
  selectedId = cell.id; view = { type: "cell" }; overlayTarget = undefined;
  render(); renderCellInStalls(cell);
};

function backButton() {
  const b = panel.querySelector("[data-back]");
  if (b) b.addEventListener("click", showStallList);
}

// ---------- Stalls ----------
function areaChip(a) {
  if (a.status === "no-score") return '<span class="badge">Not enough data to judge</span>';
  return `<span class="badge ${a.cls.key}">${a.cls.label} &middot; ${Math.round(a.score)}</span>${a.confidence === "low" ? '<span class="badge low">Low confidence</span>' : ""}`;
}

function showStallList() {
  view = { type: "list" }; selectedId = null; overlayTarget = null;
  render(); renderStallList();
}

function renderStallList() {
  const c = cat();
  const items = stalls.map(s => {
    const a = assess(stallLike(s), c.id, ctx);
    return `<li><button type="button" class="stall-item" data-id="${s.id}">
      <span class="si-top"><strong>${esc(s.name)}</strong><span>${s.rent ? peso(s.rent) + "/month" : "Rent not given"}</span></span>
      <span class="si-sub">${s.size ? s.size + " sqm &middot; " : ""}${useLabel(s.use)} &middot; ${s.verified ? "Verified (sample)" : "Unverified"} &middot; ${srcLabel(s)}</span>
      <span class="si-area">${areaChip(a)}</span></button></li>`;
  }).join("");
  panel.innerHTML = `
    <h2>Stalls for rent</h2>
    <p class="sub">Free listings &middot; sample data &middot; area score shown for: ${c.label}</p>
    <button type="button" class="btn primary" id="list-stall">List your stall (free)</button>
    <ul class="stall-list">${items}</ul>
    <p class="meta">Listed in sample order, never by payment. A listing never changes a score. Change the category above to see the area scores change.</p>`;
  panel.querySelector("#list-stall").addEventListener("click", renderStallForm);
  panel.querySelectorAll(".stall-item").forEach(b => b.addEventListener("click", () => openStall(b.dataset.id)));
}

function openStall(id) {
  const s = stalls.find(x => x.id === id);
  view = { type: "stall", id }; selectedId = null; overlayTarget = stallLike(s);
  render(); renderStall(id);
}

function renderStall(id) {
  const s = stalls.find(x => x.id === id);
  if (!s) return showStallList();
  const c = cat();
  const a = assess(stallLike(s), c.id, ctx);
  let area;
  if (a.status === "no-score") {
    area = `<div class="badges"><span class="badge">Not enough data to judge</span></div>
      <p class="summary">${a.reason === "small-demand-base"
        ? `Only about ${num(a.residents)} residents are estimated within ${km(c.radius)}, too few to compare competition fairly.`
        : `Only about ${pctOf(a.completeness)}% of the data we would need for this area is surveyed or cross-checked, so we do not show a score. This does not mean there are no competitors.`}</p>
      <p class="caveat">Survey the area on foot before relying on any map.</p>`;
  } else {
    area = `<div class="badges">${areaChip(a)}</div>
      <p class="summary">${a.competitors} similar or related businesses are listed within ${km(c.radius)}, for roughly ${num(a.residents)} residents. That is a ${a.cls.label.toLowerCase()} level of competition relative to demand.${a.confidence === "low" ? " The data here is incomplete, so treat the score as a rough range." : ""}</p>
      <dl class="figs"><div class="fig"><dt>Businesses counted</dt><dd>${a.competitors}</dd></div>
      <div class="fig"><dt>Residents in circle</dt><dd>${num(a.residents)}</dd></div>
      <div class="fig wide"><dt>Data completeness</dt><dd>${pctOf(a.completeness)}%<div class="bar" aria-hidden="true"><span style="width:${pctOf(a.completeness)}%"></span></div></dd></div></dl>
      <p class="caveat">${caveatFor(a.cls)}</p>`;
  }
  panel.innerHTML = `
    <button type="button" class="btn ghost" data-back>&larr; Back to stalls</button>
    <h2>${esc(s.name)}</h2>
    <p class="sub">Stall for rent &middot; ${s.source === "sample" ? "Sample listing" : "Demo listing (not saved)"}</p>
    <div class="badges"><span class="badge ${s.verified ? "green" : ""}">${s.verified ? "Verified (sample)" : "Unverified"}</span><span class="badge">Owner-submitted (${srcLabel(s)})</span></div>
    <dl class="figs">
      <div class="fig"><dt>Asking rent (owner-stated)</dt><dd>${s.rent ? peso(s.rent) + "/month" : "Not given"}</dd></div>
      <div class="fig"><dt>Size</dt><dd>${s.size ? s.size + " sqm" : "Not given"}</dd></div>
      <div class="fig wide"><dt>Allowed use</dt><dd>${useLabel(s.use)}</dd></div></dl>
    <h3 class="sec">About the area: ${c.label}</h3>
    ${area}
    <p class="safety"><strong>Stay safe.</strong> HanapBenta does not handle rent payments or contracts. Never pay in advance before you see the stall and check the owner.</p>
    <div class="actions"><button type="button" class="btn" id="contact">Show contact</button><button type="button" class="btn ghost" id="report">Report this listing</button></div>
    <p class="meta" id="stall-msg" aria-live="polite"></p>
    <p class="meta">This listing does not change the area's score. Change the category above to see another score for this spot.</p>`;
  backButton();
  const msg = panel.querySelector("#stall-msg");
  panel.querySelector("#contact").addEventListener("click", () => {
    msg.textContent = s.contact === "show" ? "Sample contact: not a real number." : "In the real app, this owner chooses to share contact details only after an inquiry. Nothing is shown in this demo.";
  });
  panel.querySelector("#report").addEventListener("click", () => { msg.textContent = "Thanks. In the real app this goes to a moderator."; });
}

function renderCellInStalls(cell) {
  renderPanel(cell);
  panel.insertAdjacentHTML("afterbegin", '<button type="button" class="btn ghost" data-back>&larr; Back to stalls</button>');
  backButton();
}

// ---------- List your stall (demo form) ----------
function renderStallForm() {
  view = { type: "form" }; selectedId = null; overlayTarget = null; formLoc = null;
  render();
  panel.innerHTML = `
    <button type="button" class="btn ghost" data-back>&larr; Back to stalls</button>
    <h2>List your stall (free)</h2>
    <p class="sub">Demo only: nothing is saved or sent. Do not type real personal details.</p>
    <form id="stall-form" class="stall-form">
      <label class="field">Short description<input name="name" maxlength="60" placeholder="e.g. Corner stall near the market"></label>
      <div class="field"><span class="lbl">Location</span><p id="loc-status" class="meta">Click the map to place your stall.</p></div>
      <div class="row2">
        <label class="field">Size in sqm (optional)<input name="size" type="number" min="1" max="500" inputmode="numeric"></label>
        <label class="field">Asking rent per month, &#8369; (optional)<input name="rent" type="number" min="0" max="1000000" inputmode="numeric"></label>
      </div>
      <label class="field">Allowed use<select name="use">${USE_OPTIONS.map(u => `<option value="${u.id}">${u.label}</option>`).join("")}</select></label>
      <label class="field">Contact details<select name="contact"><option value="inquiry">Hide until someone sends an inquiry</option><option value="show">Show on the listing</option></select></label>
      <label class="check"><input type="checkbox" name="consent" required><span>I agree these details are shown publicly. Listing is free. I will not add ID numbers, payment details, or photos of people.</span></label>
      <p id="form-msg" class="meta" role="alert"></p>
      <button type="submit" class="btn primary">Post sample listing</button>
    </form>`;
  backButton();
  panel.querySelector("#stall-form").addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!formLoc) { panel.querySelector("#form-msg").textContent = "Please click the map to set the location first."; return; }
    demoCount += 1;
    const s = {
      id: "D" + String(demoCount).padStart(2, "0"), name: (f.get("name") || "").trim() || "My stall (demo)",
      x: formLoc.x, y: formLoc.y, size: Number(f.get("size")) || 0, rent: Number(f.get("rent")) || 0,
      use: f.get("use"), contact: f.get("contact"), verified: false, source: "demo"
    };
    stalls.push(s); formLoc = null;
    openStall(s.id);
  });
}

function setFormLoc(cell, e) {
  let x = cell.cx, y = cell.cy;
  if (e && typeof e.clientX === "number") {
    const pt = map.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(map.getScreenCTM().inverse());
    x = Math.max(0, Math.min(AREA.width, p.x * UNIT)); y = Math.max(0, Math.min(AREA.height, p.y * UNIT));
  }
  formLoc = { x, y };
  render();
  const st = panel.querySelector("#loc-status");
  if (st) st.textContent = `Location set near cell ${nearestCell(x, y).id}. Click again to move it.`;
}

// ---------- Customer shop finder ----------
function shopsNear(from, catId, n) {
  return SAMPLE_BUSINESSES.filter(b => b.category === catId)
    .map(b => ({ b, d: distance(from.cx, from.cy, b.x, b.y) })).sort((a, b) => a.d - b.d).slice(0, n);
}
const dist = d => (d < 1000 ? Math.round(d / 10) * 10 + " m" : (d / 1000).toFixed(1) + " km");

function renderShops() {
  const c = cat();
  const rows = shopsNear(origin, c.id, 10).map((n, i) =>
    `<li><span class="num">${i + 1}</span><span class="sn">${c.label} ${n.b.id.slice(1)}<small>${dist(n.d)} away &middot; sample listing</small></span></li>`).join("");
  panel.innerHTML = `
    <h2>Find shops</h2>
    <p class="sub">Showing ${c.label.toLowerCase()} shops nearest to cell ${origin.id}. Tap a hexagon to change where you are. The category follows the dropdown above.</p>
    <ol class="shop-list">${rows}</ol>
    <p class="meta">Ordered by distance only. Listing or paying never changes the order. All shops here are sample data.</p>
    <p class="caveat">Shop owners: in the real app you can list or claim your shop for free and see your own area's score.</p>`;
}