import { buildCsvContent, formatINR, roundCurrency } from './formatters.ts';

export type TenureUnit = 'months' | 'years';

export interface EmiInput {
  principal: number;
  annualRate: number;
  tenure: number;
  tenureUnit: TenureUnit;
  startDate?: string;
}

export interface AmortizationRow {
  month: number;
  dateLabel?: string;
  openingBalance: number;
  emi: number;
  principal: number;
  interest: number;
  closingBalance: number;
}

export interface EmiCalculationResult {
  principal: number;
  annualRate: number;
  totalMonths: number;
  monthlyEmi: number;
  totalInterest: number;
  totalAmountPayable: number;
  principalPercentage: number;
  interestPercentage: number;
  schedule: AmortizationRow[];
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    principal?: string;
    annualRate?: string;
    tenure?: string;
    startDate?: string;
  };
}

export const EMI_DEFAULT_INPUT: EmiInput = {
  principal: 1000000,
  annualRate: 12,
  tenure: 5,
  tenureUnit: 'years',
  startDate: '',
};

export const EMI_LOAN_PRESETS = [
  { label: '₹5L', value: 500000 },
  { label: '₹10L', value: 1000000 },
  { label: '₹25L', value: 2500000 },
  { label: '₹50L', value: 5000000 },
  { label: '₹1Cr', value: 10000000 },
] as const;

export const EMI_RATE_PRESETS = [8.5, 10, 12, 14, 16, 18] as const;

export const EMI_TENURE_PRESETS = [
  { label: '1 Yr', tenure: 1, unit: 'years' as TenureUnit },
  { label: '3 Yrs', tenure: 3, unit: 'years' as TenureUnit },
  { label: '5 Yrs', tenure: 5, unit: 'years' as TenureUnit },
  { label: '7 Yrs', tenure: 7, unit: 'years' as TenureUnit },
  { label: '10 Yrs', tenure: 10, unit: 'years' as TenureUnit },
] as const;

const MAX_TENURE_MONTHS = 600; // 50 years

function formatMonthLabel(startDate: string, monthOffset: number): string | undefined {
  if (!startDate) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return undefined;

  const targetMonthTotal = year * 12 + monthIndex + monthOffset;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonth = targetMonthTotal % 12;
  const safeDate = new Date(Date.UTC(targetYear, targetMonth, 1));
  return safeDate.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getTotalMonths(tenure: number, tenureUnit: TenureUnit): number {
  if (!Number.isFinite(tenure)) return NaN;
  const raw = tenureUnit === 'years' ? tenure * 12 : tenure;
  return Math.round(raw * 1000) / 1000;
}

export function validateEmiInput(input: EmiInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (!Number.isFinite(input.principal) || input.principal <= 0) {
    errors.principal =
      input.principal < 0
        ? 'Loan amount cannot be negative.'
        : 'Enter a valid loan amount greater than ₹0.';
  } else if (input.principal > 1000000000) {
    errors.principal = 'Loan amount cannot exceed ₹100 Crore.';
  }

  if (!Number.isFinite(input.annualRate) || input.annualRate < 0) {
    errors.annualRate =
      input.annualRate < 0
        ? 'Interest rate cannot be negative.'
        : 'Enter a valid annual interest rate (0% or higher).';
  } else if (input.annualRate > 100) {
    errors.annualRate = 'Interest rate cannot exceed 100% per annum.';
  }

  const totalMonths = getTotalMonths(input.tenure, input.tenureUnit);
  if (!Number.isFinite(input.tenure) || input.tenure <= 0) {
    errors.tenure =
      input.tenure < 0
        ? 'Loan tenure cannot be negative.'
        : 'Enter a valid tenure greater than 0.';
  } else if (!Number.isInteger(totalMonths) || totalMonths < 1) {
    errors.tenure =
      input.tenureUnit === 'months'
        ? 'Tenure in months must be a whole number (at least 1 month).'
        : 'Tenure must resolve to a whole number of months (e.g. 1, 1.5, 5 years).';
  } else if (totalMonths > MAX_TENURE_MONTHS) {
    errors.tenure = 'Maximum supported tenure is 600 months (50 years).';
  }

  if (input.startDate && input.startDate.trim() !== '') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate.trim())) {
      errors.startDate = 'Enter a valid EMI start date.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function calculateEmi(input: EmiInput): EmiCalculationResult {
  const validation = validateEmiInput(input);
  if (!validation.valid) {
    const firstError = Object.values(validation.errors)[0] || 'Invalid EMI input.';
    throw new Error(firstError);
  }

  const P = roundCurrency(input.principal);
  const annualRate = roundCurrency(input.annualRate);
  const n = getTotalMonths(input.tenure, input.tenureUnit);
  const r = input.annualRate / 12 / 100;

  let monthlyEmi: number;
  if (r === 0) {
    monthlyEmi = roundCurrency(P / n);
  } else {
    const factor = Math.pow(1 + r, n);
    const rawEmi = (P * r * factor) / (factor - 1);
    monthlyEmi = roundCurrency(rawEmi);
  }

  const schedule: AmortizationRow[] = [];
  let openingBalance = P;
  let totalInterest = 0;
  let totalAmountPayable = 0;

  for (let month = 1; month <= n; month++) {
    const interest = r === 0 ? 0 : roundCurrency(openingBalance * r);
    let principalPaid: number;
    let emiPaid: number;
    let closingBalance: number;

    if (month === n) {
      // Adjust final instalment to eliminate cumulative rounding drift
      principalPaid = roundCurrency(openingBalance);
      emiPaid = roundCurrency(principalPaid + interest);
      closingBalance = 0;
    } else {
      principalPaid = roundCurrency(monthlyEmi - interest);
      if (principalPaid > openingBalance) {
        principalPaid = roundCurrency(openingBalance);
        emiPaid = roundCurrency(principalPaid + interest);
      } else {
        emiPaid = monthlyEmi;
      }
      closingBalance = roundCurrency(openingBalance - principalPaid);
    }

    totalInterest = roundCurrency(totalInterest + interest);
    totalAmountPayable = roundCurrency(totalAmountPayable + emiPaid);

    const dateLabel = input.startDate ? formatMonthLabel(input.startDate, month - 1) : undefined;

    schedule.push({
      month,
      dateLabel,
      openingBalance,
      emi: emiPaid,
      principal: principalPaid,
      interest,
      closingBalance,
    });

    openingBalance = closingBalance;
  }

  const interestPercentage =
    totalAmountPayable > 0 ? roundCurrency((totalInterest / totalAmountPayable) * 100) : 0;
  const principalPercentage =
    totalAmountPayable > 0 ? roundCurrency(100 - interestPercentage) : 100;

  return {
    principal: P,
    annualRate,
    totalMonths: n,
    monthlyEmi,
    totalInterest,
    totalAmountPayable,
    principalPercentage,
    interestPercentage,
    schedule,
  };
}

export function formatEmiSummaryText(
  input: EmiInput,
  result: EmiCalculationResult
): string {
  const tenureText =
    input.tenureUnit === 'years'
      ? `${input.tenure} Year${input.tenure === 1 ? '' : 's'} (${result.totalMonths} months)`
      : `${result.totalMonths} Month${result.totalMonths === 1 ? '' : 's'}`;

  const lines = [
    'ArthoVista Business Loan EMI Summary',
    '-------------------------------------',
    `Loan Amount: ${formatINR(result.principal)}`,
    `Interest Rate: ${result.annualRate}% p.a.`,
    `Loan Tenure: ${tenureText}`,
    ...(input.startDate ? [`EMI Start Date: ${input.startDate}`] : []),
    `Monthly EMI: ${formatINR(result.monthlyEmi)}`,
    `Total Interest Payable: ${formatINR(result.totalInterest)} (${result.interestPercentage}%)`,
    `Total Amount Payable: ${formatINR(result.totalAmountPayable)}`,
  ];

  return lines.join('\n');
}

export function buildEmiScheduleCsv(
  result: EmiCalculationResult,
  hasDateColumn: boolean
): string {
  const headers = [
    'Month',
    ...(hasDateColumn ? ['Schedule Month'] : []),
    'Opening Balance (INR)',
    'EMI (INR)',
    'Principal (INR)',
    'Interest (INR)',
    'Closing Balance (INR)',
  ];

  const rows = result.schedule.map((row) => [
    row.month,
    ...(hasDateColumn ? [row.dateLabel || ''] : []),
    row.openingBalance.toFixed(2),
    row.emi.toFixed(2),
    row.principal.toFixed(2),
    row.interest.toFixed(2),
    row.closingBalance.toFixed(2),
  ]);

  return buildCsvContent(headers, rows);
}
