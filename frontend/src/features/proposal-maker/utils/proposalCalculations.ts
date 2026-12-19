import type {
  DiscountType,
  ProposalRecord,
  ProposalServiceItem,
} from '../types/proposal.types';

export const MAX_DECIMAL_12_2 = 9_999_999_999.99;
export const MAX_DECIMAL_12_2_CENTS = 999_999_999_999n;
export const MAX_DECIMAL_10_2 = 99_999_999.99;

export interface LineItemCalculationInput {
  quantity: number;
  unitPrice: number;
  discountType?: DiscountType;
  discountValue?: number;
  discountPercent?: number;
  taxApplicable?: boolean;
  gstApplicable?: boolean;
  taxRate?: number;
  gstRate?: number;
}

export interface LineItemCalculationOutput {
  quantity: number;
  unitPrice: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxApplicable: boolean;
  taxRate: number;
  taxAmount: number;
  lineSubtotal: number;
  lineTotal: number;
  validationError?: string | null;
  // Backward-compatible aliases for Phase 1 consumers/tests
  subtotal: number;
  total: number;
}

function toCentsBigInt(value: number): bigint {
  if (!Number.isFinite(value) || Math.abs(value) > 1e15) return 0n;
  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(6);
  const [intPart, fracPart] = fixed.split('.');
  const centsBase = BigInt(intPart) * 100n + BigInt(fracPart.slice(0, 2));
  const remDigit = Number(fracPart[2] || '0');
  const rounded = remDigit >= 5 ? centsBase + 1n : centsBase;
  return negative ? -rounded : rounded;
}

function roundHalfUpBigInt(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const q = absNum / denominator;
  const r = absNum % denominator;
  const rounded = r * 2n >= denominator ? q + 1n : q;
  return negative ? -rounded : rounded;
}

function fromCentsBigInt(cents: bigint): number {
  return Number(cents) / 100;
}

/**
 * Validates a line item using the exact same rules & DECIMAL(12,2)/DECIMAL(10,2)
 * ceilings as the authoritative backend financial engine.
 */
export function validateProposalLineItem(
  input: LineItemCalculationInput,
  name = 'Line item'
): string | null {
  const quantity = Number(input.quantity);
  const unitPrice = Number(input.unitPrice);
  const discountType: DiscountType =
    input.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(
    input.discountValue !== undefined
      ? input.discountValue
      : input.discountPercent ?? 0
  );
  const taxApplicable =
    input.taxApplicable !== undefined
      ? Boolean(input.taxApplicable)
      : input.gstApplicable !== undefined
        ? Boolean(input.gstApplicable)
        : true;
  const taxRate = taxApplicable
    ? Number(input.taxRate !== undefined ? input.taxRate : input.gstRate ?? 18)
    : 0;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return `"${name}" quantity must be greater than 0.`;
  }
  if (quantity > MAX_DECIMAL_10_2) {
    return `"${name}" quantity exceeds maximum supported limit (${MAX_DECIMAL_10_2}).`;
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    return `"${name}" unit price cannot be negative.`;
  }
  if (unitPrice > MAX_DECIMAL_12_2) {
    return `"${name}" unit price exceeds maximum supported limit (${MAX_DECIMAL_12_2}).`;
  }
  if (!Number.isFinite(discountValue) || discountValue < 0) {
    return `"${name}" discount cannot be negative.`;
  }
  if (discountType === 'percentage' && discountValue > 100) {
    return `"${name}" percentage discount cannot exceed 100%.`;
  }
  if (discountType === 'fixed' && discountValue > MAX_DECIMAL_12_2) {
    return `"${name}" fixed discount exceeds maximum supported limit.`;
  }
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    return `"${name}" tax rate must be between 0% and 100%.`;
  }

  const qtyCents = toCentsBigInt(quantity);
  if (qtyCents <= 0n) {
    return `"${name}" quantity must be at least 0.01.`;
  }
  const unitCents = toCentsBigInt(unitPrice);
  const grossCents = roundHalfUpBigInt(qtyCents * unitCents, 100n);
  if (grossCents > MAX_DECIMAL_12_2_CENTS) {
    return `"${name}" gross amount exceeds currency limit (₹9,99,99,99,999.99).`;
  }

  let discountCents = 0n;
  if (discountType === 'fixed') {
    discountCents = toCentsBigInt(discountValue);
    if (discountCents > grossCents) {
      return `"${name}" fixed discount cannot exceed line gross amount.`;
    }
  } else {
    discountCents = roundHalfUpBigInt(grossCents * toCentsBigInt(discountValue), 10000n);
  }

  const netCents = grossCents - discountCents;
  const taxCents = taxApplicable
    ? roundHalfUpBigInt(netCents * toCentsBigInt(taxRate), 10000n)
    : 0n;
  if (netCents + taxCents > MAX_DECIMAL_12_2_CENTS) {
    return `"${name}" total exceeds currency limit (₹9,99,99,99,999.99).`;
  }

  return null;
}

/**
 * Computes client-side live line item totals using BigInt integer-paise scaling
 * matching the authoritative backend financial engine.
 */
export function calculateServiceLineItem(
  input: LineItemCalculationInput
): LineItemCalculationOutput {
  const validationError = validateProposalLineItem(input);

  const quantity = Math.max(0, Number.isFinite(Number(input.quantity)) ? Number(input.quantity) : 0);
  const unitPrice = Math.max(0, Number.isFinite(Number(input.unitPrice)) ? Number(input.unitPrice) : 0);
  const discountType: DiscountType =
    input.discountType === 'fixed' ? 'fixed' : 'percentage';
  const rawDiscVal =
    input.discountValue !== undefined
      ? Number(input.discountValue)
      : Number(input.discountPercent ?? 0);
  const discountValue = Math.max(0, Number.isFinite(rawDiscVal) ? rawDiscVal : 0);
  const taxApplicable =
    input.taxApplicable !== undefined
      ? Boolean(input.taxApplicable)
      : input.gstApplicable !== undefined
        ? Boolean(input.gstApplicable)
        : true;
  const rawTaxRate =
    input.taxRate !== undefined ? Number(input.taxRate) : Number(input.gstRate ?? 18);
  const taxRate = taxApplicable
    ? Math.min(100, Math.max(0, Number.isFinite(rawTaxRate) ? rawTaxRate : 0))
    : 0;

  const qtyCents = toCentsBigInt(Math.min(quantity, MAX_DECIMAL_10_2));
  const unitCents = toCentsBigInt(Math.min(unitPrice, MAX_DECIMAL_12_2));
  const grossCents = roundHalfUpBigInt(qtyCents * unitCents, 100n);

  let discountCents = 0n;
  if (discountType === 'fixed') {
    const rawFixedCents = toCentsBigInt(Math.min(discountValue, MAX_DECIMAL_12_2));
    discountCents = rawFixedCents > grossCents ? grossCents : rawFixedCents;
  } else {
    const clampedPct = Math.min(100, discountValue);
    discountCents = roundHalfUpBigInt(grossCents * toCentsBigInt(clampedPct), 10000n);
  }

  const netCents = grossCents > discountCents ? grossCents - discountCents : 0n;
  const taxCents = taxApplicable
    ? roundHalfUpBigInt(netCents * toCentsBigInt(taxRate), 10000n)
    : 0n;
  const totalCents = netCents + taxCents;

  const lineSubtotal = fromCentsBigInt(netCents);
  const lineTotal = fromCentsBigInt(totalCents);

  return {
    quantity: fromCentsBigInt(qtyCents),
    unitPrice: fromCentsBigInt(unitCents),
    discountType,
    discountValue:
      discountType === 'percentage' ? Math.min(100, discountValue) : discountValue,
    discountAmount: fromCentsBigInt(discountCents),
    taxApplicable,
    taxRate,
    taxAmount: fromCentsBigInt(taxCents),
    lineSubtotal,
    lineTotal,
    validationError,
    subtotal: lineSubtotal,
    total: lineTotal,
  };
}

export interface ProposalTotalsSummary {
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  totalTax: number;
  totalGst: number;
  grandTotal: number;
  effectiveDiscountPercent: number;
  overflowError: string | null;
}

export function calculateProposalTotals(
  items: Array<
    Pick<
      ProposalServiceItem,
      'quantity' | 'unitPrice' | 'discountAmount' | 'lineSubtotal' | 'taxAmount' | 'lineTotal'
    > & { subtotal?: number; total?: number }
  >
): ProposalTotalsSummary {
  let grossCents = 0n;
  let discountCents = 0n;
  let netCents = 0n;
  let taxCents = 0n;

  for (const item of items) {
    const qtyCents = toCentsBigInt(Math.max(0, Number(item.quantity) || 0));
    const unitCents = toCentsBigInt(Math.max(0, Number(item.unitPrice) || 0));
    grossCents += roundHalfUpBigInt(qtyCents * unitCents, 100n);
    discountCents += toCentsBigInt(Math.max(0, Number(item.discountAmount) || 0));
    const netVal =
      item.lineSubtotal !== undefined ? item.lineSubtotal : item.subtotal ?? 0;
    netCents += toCentsBigInt(Math.max(0, Number(netVal) || 0));
    taxCents += toCentsBigInt(Math.max(0, Number(item.taxAmount) || 0));
  }

  const grandTotalCents = netCents + taxCents;
  const overflowError =
    grossCents > MAX_DECIMAL_12_2_CENTS || grandTotalCents > MAX_DECIMAL_12_2_CENTS
      ? 'Proposal total exceeds the maximum supported currency limit (₹9,99,99,99,999.99).'
      : null;

  const subtotal = fromCentsBigInt(grossCents);
  const totalDiscount = fromCentsBigInt(discountCents);
  const taxableAmount = fromCentsBigInt(netCents);
  const totalTax = fromCentsBigInt(taxCents);
  const grandTotal = fromCentsBigInt(grandTotalCents);
  const effectiveDiscountPercent =
    subtotal > 0 ? Math.round(((totalDiscount / subtotal) * 100) * 100) / 100 : 0;

  return {
    subtotal,
    totalDiscount,
    taxableAmount,
    totalTax,
    totalGst: totalTax,
    grandTotal,
    effectiveDiscountPercent,
    overflowError,
  };
}

export function formatProposalCode(
  prefix: string,
  format: string,
  sequenceNumber: number,
  year = new Date().getFullYear()
): string {
  const cleanPrefix = (prefix || 'AV-PROP').trim();
  const paddedSeq = String(Math.max(1, Math.floor(sequenceNumber))).padStart(4, '0');
  const template = (format || '{PREFIX}-{YYYY}-{SEQ}').trim();

  return template
    .replace(/\{PREFIX\}/g, cleanPrefix)
    .replace(/\{YYYY\}/g, String(year))
    .replace(/\{YY\}/g, String(year).slice(-2))
    .replace(/\{SEQ\}/g, paddedSeq);
}

export function formatInr(value: number): string {
  return `₹${(Number(value) || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

export function getProposalSalespersonName(p: ProposalRecord): string {
  if (p.assignedSalesperson) {
    return `${p.assignedSalesperson.firstName} ${p.assignedSalesperson.lastName}`.trim();
  }
  return 'Unassigned';
}
