/**
 * Canadian (Alberta) Income Tax Calculations — Tax Year 2025
 */

export const TAX_YEAR = "2025";

const TAX_CONFIG = {
  federal: {
    basicPersonalAmount: 16129,
    brackets: [
      { min: 0,       max: 57375,    rate: 0.145 },
      { min: 57375,   max: 114750,   rate: 0.205 },
      { min: 114750,  max: 177882,   rate: 0.26  },
      { min: 177882,  max: 253414,   rate: 0.29  },
      { min: 253414,  max: Infinity, rate: 0.33  }
    ]
  },
  alberta: {
    basicPersonalAmount: 21885,
    brackets: [
      { min: 0,       max: 60000,    rate: 0.08  },
      { min: 60000,   max: 151234,   rate: 0.10  },
      { min: 151234,  max: 181481,   rate: 0.12  },
      { min: 181481,  max: 241974,   rate: 0.13  },
      { min: 241974,  max: 362961,   rate: 0.14  },
      { min: 362961,  max: Infinity, rate: 0.15  }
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

function calculateMarginalTax(taxableIncome: number, brackets: typeof TAX_CONFIG.federal.brackets): number {
  let tax = 0;
  let remaining = taxableIncome;
  for (const bracket of brackets) {
    if (remaining <= 0) break;
    const taxableInBracket = Math.min(remaining, bracket.max - bracket.min);
    if (taxableInBracket <= 0) continue;
    tax += taxableInBracket * bracket.rate;
    remaining -= taxableInBracket;
  }
  return tax;
}

export function calculateFederalTax(grossIncome: number): number {
  const taxableIncome = Math.max(0, grossIncome - TAX_CONFIG.federal.basicPersonalAmount);
  return calculateMarginalTax(taxableIncome, TAX_CONFIG.federal.brackets);
}

export function calculateAlbertaTax(grossIncome: number): number {
  const taxableIncome = Math.max(0, grossIncome - TAX_CONFIG.alberta.basicPersonalAmount);
  return calculateMarginalTax(taxableIncome, TAX_CONFIG.alberta.brackets);
}

export function calculateCPP(grossIncome: number): { cpp1: number; cpp2: number; total: number } {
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

export function calculateEI(grossIncome: number): number {
  const { ei } = TAX_CONFIG;
  return Math.min(Math.min(grossIncome, ei.maxInsurableEarnings) * ei.rate, ei.maxPremium);
}

export interface NetIncomeResult {
  grossIncome: number;
  federalTax: number;
  albertaTax: number;
  cpp: { cpp1: number; cpp2: number; total: number };
  ei: number;
  totalDeductions: number;
  netAnnual: number;
  netMonthly: number;
  effectiveTaxRate: number;
}

export function calculateNetIncome(grossIncome: number): NetIncomeResult {
  const federalTax = calculateFederalTax(grossIncome);
  const albertaTax = calculateAlbertaTax(grossIncome);
  const cpp = calculateCPP(grossIncome);
  const ei = calculateEI(grossIncome);
  const totalDeductions = federalTax + albertaTax + cpp.total + ei;
  const netAnnual = grossIncome - totalDeductions;

  return {
    grossIncome,
    federalTax,
    albertaTax,
    cpp,
    ei,
    totalDeductions,
    netAnnual,
    netMonthly: netAnnual / 12,
    effectiveTaxRate: grossIncome > 0 ? totalDeductions / grossIncome : 0
  };
}

export function calculateDualIncome(income1: number, income2: number) {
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
      effectiveTaxRate: (income1 + income2) > 0
        ? (person1.totalDeductions + person2.totalDeductions) / (income1 + income2)
        : 0
    }
  };
}
