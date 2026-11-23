// Run with: node score.test.js
const assert = require("assert");
const S = require("./score.js");
const { CONFIG, kernel, computeRatio, computeScore, classify, gather, assess, buildContext } = S;

// Worked example from the pitch: CP = 6.4, 8,000 residents, R_ref = 0.50 -> about 61.5 (orange)
const r = computeRatio(6.4, 8000);
assert.strictEqual(+r.toFixed(2), 0.8);
assert.strictEqual(+computeScore(r, 0.5).toFixed(1), 61.5);
assert.strictEqual(classify(computeScore(r, 0.5)).key, "orange");
assert.strictEqual(classify(24.9).key, "green");
assert.strictEqual(classify(25).key, "yellow");
assert.strictEqual(classify(75).key, "red");

// Kernel: full weight at the center, zero at the edge
assert.strictEqual(kernel(0), 1);
assert.strictEqual(kernel(0.5), 0.5);
assert.strictEqual(kernel(1), 0);

// Catchment: eatery radius 1,000 m. Weights = similarity x confidence x distance weight.
const cell = { cx: 0, cy: 0, completeness: 0.9 };
const businesses = [
  { x: 0, y: 0, category: "eatery", q: 1 },     // weight 1.0
  { x: 500, y: 0, category: "eatery", q: 1 },   // weight 0.5
  { x: 2000, y: 0, category: "eatery", q: 1 },  // outside the catchment
  { x: 0, y: 100, category: "sari", q: 1 },     // related: 0.5 x 0.9 = 0.45
  { x: 0, y: 100, category: "laundry", q: 1 }   // unrelated: ignored
];
const people = [{ x: 0, y: 0, residents: 600 }, { x: 5000, y: 0, residents: 999 }];
const g = gather(cell, "eatery", { businesses, people });
assert.strictEqual(g.count, 3);
assert.strictEqual(+g.cp.toFixed(2), 1.95);
assert.strictEqual(g.residents, 600);

// Larger radius includes more residents (sari 300 m, eatery 1 km, laundry 2 km)
const far = [{ x: 500, y: 0, residents: 100 }, { x: 1500, y: 0, residents: 100 }];
const res = id => gather(cell, id, { businesses: [], people: far }).residents;
assert.deepStrictEqual([res("sari"), res("eatery"), res("laundry")], [0, 100, 200]);

// The reference ratio is the median of eligible cells; a single eligible cell scores 50
const ctx = buildContext([cell], businesses, people);
assert.strictEqual(+assess(cell, "eatery", ctx).score.toFixed(1), 50);

// Gate: below the completeness gate, never a score
const thin = { cx: 0, cy: 0, completeness: 0.3 };
assert.strictEqual(assess(thin, "eatery", ctx).status, "no-score");
assert.strictEqual(assess(thin, "eatery", ctx).score, undefined);
// Minimum demand base
const empty = buildContext([cell], businesses, [{ x: 0, y: 0, residents: 100 }]);
assert.strictEqual(assess(cell, "eatery", empty).reason, "small-demand-base");
// Low confidence band
const mid = { cx: 0, cy: 0, completeness: 0.6 };
assert.strictEqual(assess(mid, "eatery", ctx).confidence, "low");
console.log("All score tests passed.");