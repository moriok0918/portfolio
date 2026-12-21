"use strict";

const CATEGORIES = [
  {
    id: "housing",
    name: "住居費",
    color: "#c6537a",
    subcategories: [{ name: "家賃", weight: 100 }],
  },
  {
    id: "living",
    name: "生活費",
    color: "#e58e5a",
    subcategories: [
      { name: "食費", weight: 40 },
      { name: "光熱費", weight: 15 },
      { name: "通信費", weight: 10 },
      { name: "交通費", weight: 15 },
      { name: "医療費", weight: 10 },
    ],
  },
  {
    id: "beauty",
    name: "美容",
    color: "#8f6fc8",
    subcategories: [
      { name: "美容", weight: 30 },
      { name: "衣服", weight: 20 },
      { name: "化粧品", weight: 20 },
    ],
  },
  {
    id: "social",
    name: "交際",
    color: "#4d9db8",
    subcategories: [
      { name: "外食", weight: 20 },
      { name: "旅行", weight: 15 },
      { name: "趣味", weight: 15 },
      { name: "推し", weight: 40 },
    ],
  },
  {
    id: "investment",
    name: "投資",
    color: "#4f9d72",
    subcategories: [
      { name: "預金", weight: null },
      { name: "投資", weight: null },
      { name: "学習", weight: null },
    ],
  },
];

// Base values are in CATEGORIES order. Each rate is base / sum(base).
// This is the proportional redistribution after removing the tax/reserve and free categories.
const BANDS = [
  { min: 10, maxExclusive: 20, base: [30, 35, 5, 5, 10] },
  { min: 20, maxExclusive: 30, base: [28, 32, 6, 7, 12] },
  { min: 30, maxExclusive: 50, base: [25, 28, 7, 8, 16] },
  { min: 50, maxExclusive: 80, base: [20, 22, 7, 10, 23] },
  { min: 80, maxExclusive: 1001, base: [15, 18, 7, 10, 30] },
];

function roundRationalTo1000(totalYen, numerator, denominator) {
  // Round totalYen * numerator / denominator to the nearest 1,000 yen, half up.
  // Integer arithmetic avoids floating-point errors at exact half-thousand values.
  return Math.floor((2 * totalYen * numerator + 1000 * denominator) / (2000 * denominator)) * 1000;
}

function roundSubcategoryTo1000(categoryYen, weight, weightSum) {
  // Round categoryYen * weight / weightSum to the nearest 1,000 yen, half up.
  return Math.floor((2 * categoryYen * weight + 1000 * weightSum) / (2000 * weightSum)) * 1000;
}

function calculateAllocation(monthlyGrossManYen) {
  if (!Number.isInteger(monthlyGrossManYen)) {
    throw new Error("月額面は整数で入力してください");
  }
  if (monthlyGrossManYen < 10) {
    throw new Error("月額面は10万円以上で入力してください");
  }
  if (monthlyGrossManYen > 1000) {
    throw new Error("月額面は1000万円以下で入力してください");
  }

  const totalYen = monthlyGrossManYen * 10000;
  const band = BANDS.find(
    (candidate) => monthlyGrossManYen >= candidate.min && monthlyGrossManYen < candidate.maxExclusive,
  );
  const baseSum = band.base.reduce((sum, value) => sum + value, 0);

  // Exact category fractions as numerator / denominator.
  const fractions = band.base.map((base) => ({ numerator: base, denominator: baseSum }));

  // Social spending is capped at 10% of monthly gross; the excess goes to investment.
  const socialIndex = 3;
  const investmentIndex = 4;
  if (band.base[socialIndex] / baseSum > 0.1) {
    fractions[socialIndex] = { numerator: 1, denominator: 10 };
    fractions[investmentIndex] = {
      numerator:
        10 * (band.base[investmentIndex] + band.base[socialIndex]) - baseSum,
      denominator: 10 * baseSum,
    };
  }

  // Removing work tools redistributes its share across beauty, clothing,
  // cosmetics, and learning. The learning share then moves from the beauty
  // category to the investment category.
  const beautyIndex = 2;
  const savingsFraction = fractions[investmentIndex];
  const learningFraction = {
    numerator: fractions[beautyIndex].numerator * 15,
    denominator: fractions[beautyIndex].denominator * 85,
  };
  fractions[beautyIndex] = {
    numerator: fractions[beautyIndex].numerator * 70,
    denominator: fractions[beautyIndex].denominator * 85,
  };
  fractions[investmentIndex] = {
    numerator:
      savingsFraction.numerator * learningFraction.denominator +
      learningFraction.numerator * savingsFraction.denominator,
    denominator: savingsFraction.denominator * learningFraction.denominator,
  };

  const amounts = fractions.map((fraction) =>
    roundRationalTo1000(totalYen, fraction.numerator, fraction.denominator),
  );

  // The largest category absorbs the category rounding difference.
  let largestCategoryIndex = 0;
  fractions.forEach((fraction, index) => {
    const rate = fraction.numerator / fraction.denominator;
    const largestRate =
      fractions[largestCategoryIndex].numerator /
      fractions[largestCategoryIndex].denominator;
    if (rate > largestRate) {
      largestCategoryIndex = index;
    }
  });
  amounts[largestCategoryIndex] =
    totalYen -
    amounts.reduce(
      (sum, value, index) => (index === largestCategoryIndex ? sum : sum + value),
      0,
    );

  return CATEGORIES.map((category, index) => {
    const amount = amounts[index];
    let subcategories = [];

    let subAmounts;
    let largestIndex = 0;
    if (index === investmentIndex) {
      const subFractions = [
        {
          numerator: savingsFraction.numerator,
          denominator: savingsFraction.denominator * 2,
        },
        {
          numerator: savingsFraction.numerator,
          denominator: savingsFraction.denominator * 2,
        },
        learningFraction,
      ];
      subAmounts = subFractions.map((fraction) =>
        roundRationalTo1000(totalYen, fraction.numerator, fraction.denominator),
      );
      subFractions.forEach((fraction, subcategoryIndex) => {
        const rate = fraction.numerator / fraction.denominator;
        const largestRate =
          subFractions[largestIndex].numerator /
          subFractions[largestIndex].denominator;
        if (rate > largestRate) {
          largestIndex = subcategoryIndex;
        }
      });
    } else {
      const weightSum = category.subcategories.reduce(
        (sum, subcategory) => sum + subcategory.weight,
        0,
      );
      subAmounts = category.subcategories.map((subcategory) =>
        roundSubcategoryTo1000(amount, subcategory.weight, weightSum),
      );
      category.subcategories.forEach((subcategory, subcategoryIndex) => {
        if (subcategory.weight > category.subcategories[largestIndex].weight) {
          largestIndex = subcategoryIndex;
        }
      });
    }

    // Adjust the largest subcategory; ties use the first listed subcategory.
    subAmounts[largestIndex] =
      amount -
      subAmounts.reduce(
        (sum, value, subcategoryIndex) =>
          subcategoryIndex === largestIndex ? sum : sum + value,
        0,
      );

    subcategories = category.subcategories.map((subcategory, subcategoryIndex) => ({
      name: subcategory.name,
      amount: subAmounts[subcategoryIndex],
    }));

    return {
      id: category.id,
      name: category.name,
      color: category.color,
      amount,
      subcategories,
    };
  });
}

function formatYen(amount) {
  return `${amount.toLocaleString("ja-JP")}円`;
}

function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeSlice(centerX, centerY, radius, startAngle, endAngle) {
  const start = polarToCartesian(centerX, centerY, radius, endAngle);
  const end = polarToCartesian(centerX, centerY, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    `M ${centerX} ${centerY}`,
    `L ${start.x} ${start.y}`,
    `A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

function renderPieChart(results, totalYen) {
  const svg = document.querySelector("#pie-chart");
  const legend = document.querySelector("#chart-legend");
  svg.replaceChildren();
  legend.replaceChildren();

  let currentAngle = 0;
  results.forEach((result) => {
    const sliceAngle = (result.amount / totalYen) * 360;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      describeSlice(110, 110, 104, currentAngle, currentAngle + sliceAngle),
    );
    path.setAttribute("fill", result.color);
    path.setAttribute("stroke", "#ffffff");
    path.setAttribute("stroke-width", "2");
    svg.append(path);
    currentAngle += sliceAngle;

    const item = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.backgroundColor = result.color;
    const name = document.createElement("span");
    name.textContent = result.name;
    const amount = document.createElement("span");
    amount.className = "legend-amount";
    amount.textContent = formatYen(result.amount);
    item.append(swatch, name, amount);
    legend.append(item);
  });
}

function renderResults(monthlyGrossManYen, results) {
  document.querySelector("#result-income").textContent = `${monthlyGrossManYen}万円`;
  renderPieChart(results, monthlyGrossManYen * 10000);

  const container = document.querySelector("#category-results");
  container.replaceChildren();

  results.forEach((result) => {
    const card = document.createElement("article");
    card.className = "category-card";
    card.style.backgroundColor = result.color;

    const header = document.createElement("div");
    header.className = "category-header";
    const title = document.createElement("h2");
    title.className = "category-name";
    title.textContent = result.name;
    const amount = document.createElement("span");
    amount.className = "category-amount";
    amount.textContent = formatYen(result.amount);
    header.append(title, amount);
    card.append(header);

    const list = document.createElement("ul");
    list.className = "sub-list";
    result.subcategories.forEach((subcategory) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = subcategory.name;
      const subAmount = document.createElement("span");
      subAmount.className = "sub-amount";
      subAmount.textContent = formatYen(subcategory.amount);
      item.append(name, subAmount);
      list.append(item);
    });
    card.append(list);

    container.append(card);
  });
}

function parseInput(value) {
  const normalized = value.trim().replace(/[０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  );

  if (!/^-?\d+$/.test(normalized)) {
    throw new Error("月額面は整数で入力してください");
  }

  return Number(normalized);
}

function initialize() {
  const form = document.querySelector("#allocation-form");
  const input = document.querySelector("#monthly-gross");
  const error = document.querySelector("#input-error");
  const resultPanel = document.querySelector("#result-panel");

  function calculate() {
    try {
      const monthlyGrossManYen = parseInput(input.value);
      const results = calculateAllocation(monthlyGrossManYen);
      error.hidden = true;
      error.textContent = "";
      input.removeAttribute("aria-invalid");
      resultPanel.hidden = false;
      renderResults(monthlyGrossManYen, results);
    } catch (caughtError) {
      resultPanel.hidden = true;
      error.textContent = caughtError.message;
      error.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
  });


  calculate();
}

if (typeof document !== "undefined") {
  initialize();
}

if (typeof module !== "undefined") {
  module.exports = { calculateAllocation, parseInput };
}
