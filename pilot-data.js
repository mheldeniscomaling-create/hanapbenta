// REAL pilot data from the team's field count. This is NOT sample data.
// Source file: field-count-clean.csv (34 rows). Pilot area: San Miguel, Iligan.
// src: "surveyed" = counted on foot by the team; "osm" = an OpenStreetMap point the team checked on the ground.
// include: false = left out of the sari-sari count (for example a convenience chain).
// teamZone: the team's own label from the CSV notes, kept only so pilot-check.js can cross-check it.
// date_surveyed is NOT stored: the dates in the CSV run one per row from Dec 15, 2026 to Jan 17, 2027, which looks auto-filled and includes future dates.
const PILOT = {
  name: "San Miguel, Iligan",
  center: { lat: 8.236423, lon: 124.246659 },
  bbox: { south: 8.234178, west: 124.244390, north: 8.238669, east: 124.248928 }, // the 500 m pilot square
  margin: 300,        // meters surveyed outside the square, so edge cells have a full 300 m catchment
  hexSide: 50,        // meters, flat-top hexagons
  catchment: 300,     // meters, sari-sari catchment radius (same as the main prototype)
  osmMatchRadius: 40  // meters, an OSM store this close to a store found on foot counts as a match
};
const CHAIN_NAMES = ["7-eleven", "7 eleven", "ministop", "family mart", "familymart", "lawson", "alfamart"];
const POINTS = [
  {"id": "node/4566984591", "lat": 8.236702, "lon": 124.243811, "teamZone": "margin", "src": "osm", "cat": "sari-sari", "name": "SBG Grocery", "include": true, "note": "OpenStreetMap convenience store, checked on the ground."},
  {"id": "node/4567021090", "lat": 8.237755, "lon": 124.243814, "teamZone": "margin", "src": "osm", "cat": "chain", "name": "7-Eleven (convenience chain; suggest leaving out of sari-sari). About 65 m west of the square.; in 300 m margin", "include": false, "note": "Convenience chain, left out of the sari-sari count (team suggestion)."},
  {"id": "node/9662112802", "lat": 8.235054, "lon": 124.242567, "teamZone": "margin", "src": "osm", "cat": "sari-sari", "name": "Unnamed", "include": true, "note": "OpenStreetMap convenience store, checked on the ground."},
  {"id": "S001", "lat": 8.240936, "lon": 124.248, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": "Also an eatery.", "alsoEatery": true},
  {"id": "S002", "lat": 8.241189, "lon": 124.248655, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S003", "lat": 8.241588, "lon": 124.24969, "teamZone": "beyond", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S004", "lat": 8.241326, "lon": 124.249956, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S005", "lat": 8.240825, "lon": 124.249482, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S006", "lat": 8.240406, "lon": 124.248458, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S007", "lat": 8.240073, "lon": 124.248172, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S008", "lat": 8.24004, "lon": 124.248999, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S009", "lat": 8.240339, "lon": 124.249764, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S010", "lat": 8.238646, "lon": 124.249873, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S011", "lat": 8.239011, "lon": 124.248791, "teamZone": "margin", "src": "surveyed", "cat": "eatery", "include": true, "note": "Cluster of food stalls."},
  {"id": "S012", "lat": 8.238863, "lon": 124.248039, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S013", "lat": 8.239508, "lon": 124.247799, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S014", "lat": 8.240589, "lon": 124.248017, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": "Also an eatery.", "alsoEatery": true},
  {"id": "S015", "lat": 8.240939, "lon": 124.247985, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": "Also an eatery.", "alsoEatery": true},
  {"id": "S016", "lat": 8.240989, "lon": 124.246741, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S017", "lat": 8.238896, "lon": 124.247473, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S018", "lat": 8.240293, "lon": 124.246474, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S019", "lat": 8.239692, "lon": 124.246005, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S020", "lat": 8.236115, "lon": 124.248251, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S021", "lat": 8.237051, "lon": 124.248659, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S022", "lat": 8.237808, "lon": 124.248984, "teamZone": "margin", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S023", "lat": 8.237436, "lon": 124.244835, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S024", "lat": 8.234219, "lon": 124.247651, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S025", "lat": 8.23433, "lon": 124.246568, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S026", "lat": 8.234801, "lon": 124.24556, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S027", "lat": 8.234925, "lon": 124.245391, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S028", "lat": 8.235158, "lon": 124.245136, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S029", "lat": 8.235585, "lon": 124.244996, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S030", "lat": 8.235582, "lon": 124.244582, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""},
  {"id": "S031", "lat": 8.235179, "lon": 124.2445, "teamZone": "square", "src": "surveyed", "cat": "sari-sari", "include": true, "note": ""}
];
if (typeof module !== "undefined") module.exports = { PILOT, POINTS, CHAIN_NAMES };
