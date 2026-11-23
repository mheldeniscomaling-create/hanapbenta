// Run with: node score.test.js
const assert = require("assert");
const { CONFIG, computeRatio, computeScore, classify, assess } = require("./score.js");

// Worked example from the pitch: CP = 6.4, 8,000 residents, R_ref = 0.50 -> about 61.5 (orange)
const r = computeRatio(6.4, 8000);
assert.strictEqual(+r.toFixed(2), 0.8);
assert.strictEqual(+computeScore(r).toFixed(1), 61.5);
assert.strictEqual(classify(computeScore(r)).key, "orange");

// Class boundaries
assert.strictEqual(classify(24.9).key, "green");
assert.strictEqual(classify(25).key, "yellow");
assert.strictEqual(classify(75).key, "red");

// Gate: below completeness gate, never a score
const thin = { completeness: 0.3, data: { eatery: { competitors: 3, residents: 5000 } } };
assert.strictEqual(assess(thin, "eatery").status, "no-score");
assert.strictEqual(assess(thin, "eatery").score, undefined);

// Minimum demand base
const tiny = { completeness: 0.9, data: { eatery: { competitors: 1, residents: 100 } } };
assert.strictEqual(assess(tiny, "eatery").reason, "small-demand-base");

// Low confidence band
const mid = { completeness: 0.6, data: { eatery: { competitors: 3, residents: 5000 } } };
assert.strictEqual(assess(mid, "eatery").confidence, "low");
console.log("All score tests passed. R_ref =", CONFIG.refRatio);