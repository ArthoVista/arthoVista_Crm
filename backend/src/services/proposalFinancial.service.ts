/**
 * Authoritative server-side Proposal Maker financial calculation engine.
 *
 * Rounding & Precision Policy:
 * - All monetary values match PostgreSQL DECIMAL(12,2) (max 9,999,999,999.99)
 *   and quantities match DECIMAL(10,2) (max 99,999,999.99).
 * - Arithmetic runs strictly on BigInt integer paise/cents (1 unit = 100 paise)
 *   with exact half-up integer division to prevent IEEE-754 float drift and
 *   Number.MAX_SAFE_INTEGER overflows.
 * - Line & aggregate formulas (GST exclusive):
 *     gross = round2(quantity * unitPrice)
 *     discountAmount = discountType === 'fixed'
 *       ? round2(discountValue)
 *       : round2(gross * discountValue / 100)
 *     lineSubtotal = round2(gross - discountAmount)
 *     taxAmount = taxApplicable ? round2(lineSubtotal * taxRate / 100) : 0
 *     lineTotal = round2(lineSubtotal + taxAmount)
 *     subtotal = sum(gross), totalDiscount = sum(discountAmount),
 *     taxableAmount = sum(lineSubtotal), totalTax = sum(taxAmount),
 *     grandTotal = taxableAmount + totalTax
 */

export type DiscountType = 'percentage' | 'fixed';

export const MAX_DECIMAL_12_2 = 9_999_999_999.99;
export const MAX_DECIMAL_12_2_CENTS = 999_999_999_999n;
export const MAX_DECIMAL_10_2 = 99_999_999.99;
export const MAX_DECIMAL_10_2_CENTS = 9_999_999_999n;

export interface ProposalLineCalculationInput {
  serviceId?: string | null;
  name: string;
  category?: string | null;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  discountType?: DiscountType;
  discountValue?: number;
  taxApplicable?: boolean;
  taxRate?: number;
  sortOrder?: number;
}

export interface CalculatedProposalLineItem {
  serviceId: string | null;
  name: string;
  category: string | null;
  description: string | null;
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
  sortOrder: number;
}

export interface ProposalFinancialTotals {
  items: CalculatedProposalLineItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  totalTax: number;
  grandTotal: number;
}

export class ProposalFinancialValidationError extends Error {
  public readonly statusCode = 400;
  public readonly errorCode = 'INVALID_FINANCIAL_INPUT';

  constructor(message: string) {
    super(message);
    this.name = 'ProposalFinancialValidationError';
  }
}

/**
 * Parses a finite number into BigInt cents/hundredths using exact Half-Up rounding.
 */
function toCentsBigInt(value: number, label = 'Monetary value'): bigint {
  if (!Number.isFinite(value)) {
    throw new ProposalFinancialValidationError(`${label} must be finite.`);
  }
  if (Math.abs(value) > 1e15) {
    throw new ProposalFinancialValidationError(
      `${label} exceeds safe calculation bounds.`
    );
  }
  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(6); // safe deterministic decimal expansion
  const [intPart, fracPart] = fixed.split('.');
  const centsBase = BigInt(intPart) * 100n + BigInt(fracPart.slice(0, 2));
  const remDigit = Number(fracPart[2] || '0');
  const rounded = remDigit >= 5 ? centsBase + 1n : centsBase;
  return negative ? -rounded : rounded;
}

function roundHalfUpBigInt(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

function assertDecimal12_2Bounds(cents: bigint, label: string): void {
  if (cents < 0n) {
    throw new ProposalFinancialValidationError(`${label} cannot be negative.`);
  }
  if (cents > MAX_DECIMAL_12_2_CENTS) {
    throw new ProposalFinancialValidationError(
      `${label} exceeds the maximum supported currency limit (₹9,99,99,99,999.99 / 9,999,999,999.99).`
    );
  }
}

function fromCentsBigInt(cents: bigint): number {
  return Number(cents) / 100;
}

/**
 * Rounds a number to 2 decimal places using exact decimal Half-Up scaling.
 */
export function round2(value: number): number {
  return fromCentsBigInt(toCentsBigInt(value));
}

/**
 * Computes exact, decimal-safe & overflow-safe line item amounts using BigInt arithmetic.
 */
export function calculateProposalLineItem(
  raw: ProposalLineCalculationInput,
  index = 0
): CalculatedProposalLineItem {
  const name = (raw.name || '').trim();
  if (!name) {
    throw new ProposalFinancialValidationError(
      `Line item #${index + 1} requires a service name.`
    );
  }

  const quantity = Number(raw.quantity);
  const unitPrice = Number(raw.unitPrice);
  const discountType: DiscountType =
    raw.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(raw.discountValue ?? 0);
  const taxApplicable = raw.taxApplicable !== false;
  const taxRate = taxApplicable ? Number(raw.taxRate ?? 18) : 0;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" must have a quantity greater than 0.`
    );
  }
  if (quantity > MAX_DECIMAL_10_2) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" quantity exceeds maximum supported limit (${MAX_DECIMAL_10_2}).`
    );
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" cannot have a negative unit price.`
    );
  }
  if (unitPrice > MAX_DECIMAL_12_2) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" unit price exceeds maximum supported limit (${MAX_DECIMAL_12_2}).`
    );
  }
  if (!Number.isFinite(discountValue) || discountValue < 0) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" cannot have a negative discount.`
    );
  }
  if (discountType === 'percentage' && discountValue > 100) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" percentage discount cannot exceed 100%.`
    );
  }
  if (discountType === 'fixed' && discountValue > MAX_DECIMAL_12_2) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" fixed discount exceeds maximum supported limit (${MAX_DECIMAL_12_2}).`
    );
  }
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" tax rate must be between 0% and 100%.`
    );
  }

  const qtyCents = toCentsBigInt(quantity, `Line item "${name}" quantity`);
  if (qtyCents <= 0n) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" quantity must be at least 0.01.`
    );
  }
  if (qtyCents > MAX_DECIMAL_10_2_CENTS) {
    throw new ProposalFinancialValidationError(
      `Line item "${name}" quantity exceeds DECIMAL(10,2) precision.`
    );
  }

  const unitCents = toCentsBigInt(unitPrice, `Line item "${name}" unit price`);
  assertDecimal12_2Bounds(unitCents, `Line item "${name}" unit price`);

  const grossCents = roundHalfUpBigInt(qtyCents * unitCents, 100n);
  assertDecimal12_2Bounds(grossCents, `Line item "${name}" gross amount`);

  let discountCents = 0n;
  if (discountType === 'fixed') {
    discountCents = toCentsBigInt(discountValue, `Line item "${name}" discount`);
    if (discountCents > grossCents) {
      throw new ProposalFinancialValidationError(
        `Line item "${name}" fixed discount cannot exceed gross amount.`
      );
    }
  } else {
    const discBps = toCentsBigInt(discountValue, `Line item "${name}" discount %`);
    discountCents = roundHalfUpBigInt(grossCents * discBps, 10000n);
  }

  const netCents = grossCents - discountCents;
  assertDecimal12_2Bounds(netCents, `Line item "${name}" net subtotal`);

  let taxCents = 0n;
  if (taxApplicable && taxRate > 0) {
    const taxBps = toCentsBigInt(taxRate, `Line item "${name}" tax rate`);
    taxCents = roundHalfUpBigInt(netCents * taxBps, 10000n);
    assertDecimal12_2Bounds(taxCents, `Line item "${name}" tax amount`);
  }

  const totalCents = netCents + taxCents;
  assertDecimal12_2Bounds(totalCents, `Line item "${name}" line total`);

  return {
    serviceId: raw.serviceId ? String(raw.serviceId).trim() : null,
    name,
    category: raw.category ? String(raw.category).trim() : null,
    description: raw.description ? String(raw.description).trim() : null,
    quantity: fromCentsBigInt(qtyCents),
    unitPrice: fromCentsBigInt(unitCents),
    discountType,
    discountValue: round2(discountValue),
    discountAmount: fromCentsBigInt(discountCents),
    taxApplicable,
    taxRate: round2(taxRate),
    taxAmount: fromCentsBigInt(taxCents),
    lineSubtotal: fromCentsBigInt(netCents),
    lineTotal: fromCentsBigInt(totalCents),
    sortOrder: Number.isInteger(raw.sortOrder) ? Number(raw.sortOrder) : index,
  };
}

/**
 * Recalculates all line items and proposal-level aggregates on the server.
 * Client-supplied subtotal/tax/grandTotal fields are never trusted.
 */
export function calculateProposalFinancials(
  rawItems: ProposalLineCalculationInput[]
): ProposalFinancialTotals {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ProposalFinancialValidationError(
      'At least one proposal line item is required.'
    );
  }

  const items = rawItems.map((item, idx) => calculateProposalLineItem(item, idx));

  let grossCentsSum = 0n;
  let discountCentsSum = 0n;
  let netCentsSum = 0n;
  let taxCentsSum = 0n;

  for (const item of items) {
    const qtyCents = toCentsBigInt(item.quantity);
    const unitCents = toCentsBigInt(item.unitPrice);
    grossCentsSum += roundHalfUpBigInt(qtyCents * unitCents, 100n);
    discountCentsSum += toCentsBigInt(item.discountAmount);
    netCentsSum += toCentsBigInt(item.lineSubtotal);
    taxCentsSum += toCentsBigInt(item.taxAmount);
  }

  const grandTotalCents = netCentsSum + taxCentsSum;

  assertDecimal12_2Bounds(grossCentsSum, 'Proposal subtotal');
  assertDecimal12_2Bounds(discountCentsSum, 'Proposal total discount');
  assertDecimal12_2Bounds(netCentsSum, 'Proposal taxable subtotal');
  assertDecimal12_2Bounds(taxCentsSum, 'Proposal total tax');
  assertDecimal12_2Bounds(grandTotalCents, 'Proposal grand total');

  return {
    items,
    subtotal: fromCentsBigInt(grossCentsSum),
    totalDiscount: fromCentsBigInt(discountCentsSum),
    taxableAmount: fromCentsBigInt(netCentsSum),
    totalTax: fromCentsBigInt(taxCentsSum),
    grandTotal: fromCentsBigInt(grandTotalCents),
  };
}
