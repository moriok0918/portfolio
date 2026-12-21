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

assert.deepEqual(amounts(10), [35000, 41000, 5000, 6000, 13000]);
assert.deepEqual(amounts(20), [66000, 75000, 12000, 16000, 31000]);
assert.deepEqual(amounts(30), [89000, 99000, 21000, 29000, 62000]);
assert.deepEqual(amounts(50), [122000, 134000, 35000, 50000, 159000]);
assert.deepEqual(amounts(80), [150000, 180000, 58000, 80000, 332000]);
assert.deepEqual(amounts(90), [169000, 203000, 65000, 90000, 373000]);
assert.deepEqual(amounts(19), [67000, 79000, 9000, 11000, 24000]);
assert.deepEqual(amounts(29), [96000, 108000, 17000, 24000, 45000]);
assert.deepEqual(amounts(49), [146000, 162000, 34000, 47000, 101000]);
assert.deepEqual(amounts(79), [193000, 212000, 56000, 79000, 250000]);
assert.equal(amounts(310).reduce((sum, value) => sum + value, 0), 3100000);
assert.equal(amounts(1000)[3], 1000000);

assert.equal(subcategoryAmount(20, "交際", "推し・ホスト"), 7000);
assert.equal(subcategoryAmount(30, "交際", "推し・ホスト"), 12000);
assert.equal(subcategoryAmount(90, "交際", "推し・ホスト"), 35000);
assert.equal(subcategoryAmount(90, "美容", "美容"), 27000);
assert.equal(subcategoryAmount(90, "投資", "預金"), 179000);
assert.equal(subcategoryAmount(90, "投資", "投資"), 180000);
assert.equal(subcategoryAmount(90, "投資", "学習"), 14000);
assert.equal(subcategoryAmount(20, "住居費", "家賃"), 66000);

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
  const social = results.find((category) => category.name === "交際");
  assert.ok(social.amount <= totalYen / 10, `social cap at ${monthlyGross}`);
}

console.log("All allocation tests passed.");
