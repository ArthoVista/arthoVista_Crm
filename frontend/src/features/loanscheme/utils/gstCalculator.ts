import { buildCsvContent, formatINR, roundCurrency } from './formatters.ts';

export type GstMode = 'exclusive' | 'inclusive';
export type GstSupplyType = 'intra_state' | 'inter_state';

export interface GstInput {
  amount: number;
  gstRate: number;
  mode: GstMode;
  supplyType: GstSupplyType;
}

export interface GstCalculationResult {
  mode: GstMode;
  supplyType: GstSupplyType;
  gstRate: number;
  taxableAmount: number;
  totalGstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  finalAmount: number;
}

export interface GstValidationResult {
  valid: boolean;
  errors: {
    amount?: string;
    gstRate?: string;
  };
}

export const GST_DEFAULT_INPUT: GstInput = {
  amount: 100000,
  gstRate: 18,
  mode: 'exclusive',
  supplyType: 'intra_state',
};

export const GST_RATE_PRESETS = [0, 5, 12, 18, 28] as const;

export const GST_AMOUNT_PRESETS = [
  { label: '₹25K', value: 25000 },
  { label: '₹50K', value: 50000 },
  { label: '₹1L', value: 100000 },
  { label: '₹5L', value: 500000 },
  { label: '₹10L', value: 1000000 },
] as const;

export function validateGstInput(input: GstInput): GstValidationResult {
  const errors: GstValidationResult['errors'] = {};

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount =
      input.amount < 0
        ? 'Amount cannot be negative.'
        : 'Enter a valid amount greater than ₹0.';
  } else if (input.amount > 10000000000) {
    errors.amount = 'Amount is too large.';
  }

  if (!Number.isFinite(input.gstRate) || input.gstRate < 0) {
    errors.gstRate =
      input.gstRate < 0
        ? 'GST rate cannot be negative.'
        : 'Enter a valid GST rate (0% or higher).';
  } else if (input.gstRate > 100) {
    errors.gstRate = 'GST rate cannot exceed 100%.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function calculateGst(input: GstInput): GstCalculationResult {
  const validation = validateGstInput(input);
  if (!validation.valid) {
    const firstError = Object.values(validation.errors)[0] || 'Invalid GST input.';
    throw new Error(firstError);
  }

  const gstRate = roundCurrency(input.gstRate);
  let taxableAmount: number;
  let totalGstAmount: number;
  let finalAmount: number;

  if (input.mode === 'exclusive') {
    taxableAmount = roundCurrency(input.amount);
    totalGstAmount = roundCurrency((taxableAmount * gstRate) / 100);
    finalAmount = roundCurrency(taxableAmount + totalGstAmount);
  } else {
    finalAmount = roundCurrency(input.amount);
    const divisor = 100 + gstRate;
    taxableAmount = divisor > 0 ? roundCurrency((finalAmount * 100) / divisor) : finalAmount;
    totalGstAmount = roundCurrency(finalAmount - taxableAmount);
  }

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let cgstRate = 0;
  let sgstRate = 0;
  let igstRate = 0;

  if (input.supplyType === 'intra_state') {
    cgst = roundCurrency(totalGstAmount / 2);
    sgst = roundCurrency(totalGstAmount - cgst);
    cgstRate = roundCurrency(gstRate / 2);
    sgstRate = roundCurrency(gstRate / 2);
  } else {
    igst = totalGstAmount;
    igstRate = gstRate;
  }

  return {
    mode: input.mode,
    supplyType: input.supplyType,
    gstRate,
    taxableAmount,
    totalGstAmount,
    cgst,
    sgst,
    igst,
    cgstRate,
    sgstRate,
    igstRate,
    finalAmount,
  };
}

export function formatGstSummaryText(result: GstCalculationResult): string {
  const modeLabel =
    result.mode === 'exclusive' ? 'Add GST (Exclusive)' : 'Remove GST (Inclusive)';
  const supplyLabel =
    result.supplyType === 'intra_state'
      ? 'Intra-State (CGST + SGST)'
      : 'Inter-State (IGST)';

  const lines = [
    'ArthoVista GST Calculation Summary',
    '----------------------------------',
    `Calculation Mode: ${modeLabel}`,
    `Supply Type: ${supplyLabel}`,
    `GST Rate: ${result.gstRate}%`,
    `Taxable Amount: ${formatINR(result.taxableAmount)}`,
    ...(result.supplyType === 'intra_state'
      ? [
          `CGST (${result.cgstRate}%): ${formatINR(result.cgst)}`,
          `SGST (${result.sgstRate}%): ${formatINR(result.sgst)}`,
        ]
      : [`IGST (${result.igstRate}%): ${formatINR(result.igst)}`]),
    `Total GST Amount: ${formatINR(result.totalGstAmount)}`,
    `Final Invoice Amount: ${formatINR(result.finalAmount)}`,
  ];

  return lines.join('\n');
}

export function buildGstSummaryCsv(result: GstCalculationResult): string {
  const headers = ['Description', 'Rate (%)', 'Amount (INR)'];
  const rows: Array<Array<string | number>> = [
    ['Taxable Value', '', result.taxableAmount.toFixed(2)],
    ...(result.supplyType === 'intra_state'
      ? [
          ['CGST', result.cgstRate, result.cgst.toFixed(2)],
          ['SGST', result.sgstRate, result.sgst.toFixed(2)],
        ]
      : [['IGST', result.igstRate, result.igst.toFixed(2)]]),
    ['Total GST', result.gstRate, result.totalGstAmount.toFixed(2)],
    ['Grand Total', '', result.finalAmount.toFixed(2)],
  ];

  return buildCsvContent(headers, rows);
}
