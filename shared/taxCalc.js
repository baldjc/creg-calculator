/**
 * Canadian (Alberta) Income Tax Calculations
 * Tax Year: 2025
 */

const TAX_YEAR = "2025";

const TAX_CONFIG = {
  federal: {
    basicPersonalAmount: 16129,
    brackets: [
      { min: 0,       max: 57375,   rate: 0.145 },
      { min: 57375,   max: 114750,  rate: 0.205 },
      { min: 114750,  max: 177882,  rate: 0.26  },
      { min: 177882,  max: 253414,  rate: 0.29  },
      { min: 253414,  max: Infinity, rate: 0.33 }
    ]
  },
  alberta: {
    basicPersonalAmount: 21885,
    brackets: [
      { min: 0,       max: 60000,   rate: 0.08  },
      { min: 60000,   max: 151234,  rate: 0.10  },
      { min: 151234,  max: 181481,  rate: 0.12  },
      { min: 181481,  max: 241974,  rate: 0.13  },
      { min: 241974,  max: 362961,  rate: 0.14  },
      { min: 362961,  max: Infinity, rate: 0.15 }
    ]
  },
  cpp: {
    rate: 0.0595,
    maxPensionableEarnings: 71300,
    basicExemption: 3500,
    maxCPP1: 4034.10,
    cpp2Min: 71300,
    cpp2Max: 81200,
    cpp2Rate: 0.04,
    maxCPP2: 396
  },
  ei: {
    rate: 0.0164,
    maxInsurableEarnings: 65700,
    maxPremium: 1077.48
  }
};

/**
 * Calculate marginal tax using brackets
 * @param {number} taxableIncome - Taxable income after deductions
 * @param {Array} brackets - Tax bracket array
 * @returns {number} - Total tax owed
 */
function calculateMarginalTax(taxableIncome, brackets) {
  let tax = 0;
  for (const bracket of brackets) {
    if (taxableIncome <= 0) break;
    const taxableInBracket = Math.min(taxableIncome, bracket.max - bracket.min);
    if (taxableInBracket <= 0) continue;
    tax += taxableInBracket * bracket.rate;
    taxableIncome -= taxableInBracket;
  }
  return tax;
}

/**
 * Calculate federal income tax
 * @param {number} grossIncome - Annual gross income
 * @returns {number} - Federal tax owed
 */
function calculateFederalTax(grossIncome) {
  const taxableIncome = Math.max(0, grossIncome - TAX_CONFIG.federal.basicPersonalAmount);
  return calculateMarginalTax(taxableIncome, TAX_CONFIG.federal.brackets);
}

/**
 * Calculate Alberta provincial income tax
 * @param {number} grossIncome - Annual gross income
 * @returns {number} - Alberta provincial tax owed
 */
function calculateAlbertaTax(grossIncome) {
  const taxableIncome = Math.max(0, grossIncome - TAX_CONFIG.alberta.basicPersonalAmount);
  return calculateMarginalTax(taxableIncome, TAX_CONFIG.alberta.brackets);
}

/**
 * Calculate Canada Pension Plan (CPP) contributions
 * @param {number} grossIncome - Annual gross income
 * @returns {{cpp1: number, cpp2: number, total: number}}
 */
function calculateCPP(grossIncome) {
  const { cpp } = TAX_CONFIG;

  const pensionableEarnings = Math.max(0, Math.min(grossIncome, cpp.maxPensionableEarnings) - cpp.basicExemption);
  const cpp1 = Math.min(pensionableEarnings * cpp.rate, cpp.maxCPP1);

  let cpp2 = 0;
  if (grossIncome > cpp.cpp2Min) {
    const cpp2Earnings = Math.min(grossIncome, cpp.cpp2Max) - cpp.cpp2Min;
    cpp2 = Math.min(Math.max(0, cpp2Earnings) * cpp.cpp2Rate, cpp.maxCPP2);
  }

  return { cpp1, cpp2, total: cpp1 + cpp2 };
}

/**
 * Calculate Employment Insurance (EI) premiums
 * @param {number} grossIncome - Annual gross income
 * @returns {number} - EI premium
 */
function calculateEI(grossIncome) {
  const { ei } = TAX_CONFIG;
  const insurableEarnings = Math.min(grossIncome, ei.maxInsurableEarnings);
  return Math.min(insurableEarnings * ei.rate, ei.maxPremium);
}

/**
 * Calculate complete net income breakdown
 * @param {number} grossIncome - Annual gross income
 * @returns {{grossIncome, federalTax, albertaTax, cpp, ei, totalDeductions, netAnnual, netMonthly, effectiveTaxRate}}
 */
function calculateNetIncome(grossIncome) {
  const federalTax = calculateFederalTax(grossIncome);
  const albertaTax = calculateAlbertaTax(grossIncome);
  const cpp = calculateCPP(grossIncome);
  const ei = calculateEI(grossIncome);

  const totalDeductions = federalTax + albertaTax + cpp.total + ei;
  const netAnnual = grossIncome - totalDeductions;
  const netMonthly = netAnnual / 12;
  const effectiveTaxRate = totalDeductions / grossIncome;

  return {
    grossIncome,
    federalTax,
    albertaTax,
    cpp,
    ei,
    totalDeductions,
    netAnnual,
    netMonthly,
    effectiveTaxRate
  };
}

/**
 * Calculate dual household income
 * @param {number} income1 - First person's gross income
 * @param {number} income2 - Second person's gross income
 * @returns {{person1, person2, household}}
 */
function calculateDualIncome(income1, income2) {
  const person1 = calculateNetIncome(income1);
  const person2 = calculateNetIncome(income2);

  return {
    person1,
    person2,
    household: {
      grossIncome: income1 + income2,
      totalDeductions: person1.totalDeductions + person2.totalDeductions,
      netAnnual: person1.netAnnual + person2.netAnnual,
      netMonthly: person1.netMonthly + person2.netMonthly,
      effectiveTaxRate: (person1.totalDeductions + person2.totalDeductions) / (income1 + income2)
    }
  };
}

module.exports = {
  TAX_YEAR,
  TAX_CONFIG,
  calculateFederalTax,
  calculateAlbertaTax,
  calculateCPP,
  calculateEI,
  calculateNetIncome,
  calculateDualIncome
};
