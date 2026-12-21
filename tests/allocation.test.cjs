const assert = require("node:assert/strict");
const { calculateAllocation, parseInput } = require("../app.js");

function amounts(monthlyGrossManYen) {
  return calculateAllocation(monthlyGrossManYen).map((category) => category.amount);
}

function subcategoryAmount(monthlyGrossManYen, categoryName, subcategoryName) {
  const category = calculateAllocation(monthlyGrossManYen).find(
    (candidate) => candidate.name === categoryName,
  );
  return category.subcategories.find(
    (subcategory) => subcategory.name === subcategoryName,
  ).amount;
}

assert.deepEqual(amounts(10), [35000, 41000, 6000, 6000, 12000]);
assert.deepEqual(amounts(20), [66000, 76000, 14000, 16000, 28000]);
assert.deepEqual(amounts(30), [89000, 100000, 25000, 29000, 57000]);
assert.deepEqual(amounts(50), [122000, 134000, 43000, 50000, 151000]);
assert.deepEqual(amounts(80), [150000, 180000, 70000, 80000, 320000]);
assert.deepEqual(amounts(90), [169000, 203000, 79000, 90000, 359000]);
assert.deepEqual(amounts(19), [67000, 79000, 11000, 11000, 22000]);
assert.deepEqual(amounts(29), [96000, 109000, 20000, 24000, 41000]);
assert.deepEqual(amounts(49), [146000, 163000, 41000, 47000, 93000]);
assert.deepEqual(amounts(79), [193000, 212000, 67000, 79000, 239000]);
assert.equal(amounts(310).reduce((sum, value) => sum + value, 0), 3100000);
assert.equal(amounts(1000)[3], 1000000);

assert.equal(subcategoryAmount(20, "交際・娯楽", "推し・ホスト"), 7000);
assert.equal(subcategoryAmount(30, "交際・娯楽", "推し・ホスト"), 12000);
assert.equal(subcategoryAmount(90, "交際・娯楽", "推し・ホスト"), 35000);
assert.equal(subcategoryAmount(90, "美容・仕事関連", "美容"), 23000);
assert.equal(subcategoryAmount(90, "貯蓄・将来投資", "預金"), 179000);
assert.equal(subcategoryAmount(90, "貯蓄・将来投資", "投資"), 180000);

for (const monthlyGrossManYen of [10, 19, 20, 29, 30, 49, 50, 79, 80, 90, 310, 1000]) {
  const results = calculateAllocation(monthlyGrossManYen);
  assert.equal(
    results.reduce((sum, category) => sum + category.amount, 0),
    monthlyGrossManYen * 10000,
  );
  for (const category of results) {
    if (category.subcategories.length > 0) {
      assert.equal(
        category.subcategories.reduce((sum, subcategory) => sum + subcategory.amount, 0),
        category.amount,
      );
    }
  }
}

assert.equal(parseInput("２０"), 20);
assert.throws(() => parseInput("20.5"), /整数/);
assert.throws(() => parseInput(""), /整数/);
assert.throws(() => calculateAllocation(9), /10万円以上/);
assert.throws(() => calculateAllocation(1001), /1000万円以下/);

for (let monthlyGross = 10; monthlyGross <= 1000; monthlyGross += 1) {
  const results = calculateAllocation(monthlyGross);
  const totalYen = monthlyGross * 10000;
  assert.equal(
    results.reduce((sum, category) => sum + category.amount, 0),
    totalYen,
    `category total at ${monthlyGross}`,
  );
  for (const category of results) {
    assert.equal(category.amount % 1000, 0, `category unit at ${monthlyGross}`);
    assert.ok(category.amount >= 0, `category amount at ${monthlyGross}`);
    assert.equal(
      category.subcategories.reduce((sum, subcategory) => sum + subcategory.amount, 0),
      category.amount,
      `subcategory total at ${monthlyGross}`,
    );
    for (const subcategory of category.subcategories) {
      assert.equal(subcategory.amount % 1000, 0, `subcategory unit at ${monthlyGross}`);
      assert.ok(subcategory.amount >= 0, `subcategory amount at ${monthlyGross}`);
    }
  }
  const entertainment = results.find((category) => category.name === "交際・娯楽");
  assert.ok(entertainment.amount <= totalYen / 10, `entertainment cap at ${monthlyGross}`);
}

console.log("All allocation tests passed.");
