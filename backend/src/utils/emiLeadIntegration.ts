import { z } from 'zod';

export const EMI_CALCULATOR_SOURCE = 'EMI_CALCULATOR';

export const RecommendedSchemeSchema = z.object({
  schemeCode: z.string().trim().max(100).optional().default(''),
  schemeName: z.string().trim().min(1).max(200),
  category: z.string().trim().max(120).optional().default(''),
  maxBenefitDisplay: z.string().trim().max(160).optional().default(''),
  interestRateRange: z.string().trim().max(100).optional().default(''),
  matchScore: z.number().finite().min(0).max(100).optional(),
});

export const PhoneValidationStatusEnum = z.enum([
  'valid_reachable',
  'valid_unconfirmed',
  'unreachable',
  'unavailable',
  'invalid_format',
]);

export const EmiCalculatorWebhookPayloadSchema = z.object({
  eventId: z.string().trim().max(240).optional(),
  externalLeadId: z.string().trim().max(240).optional(),
  name: z.string().trim().min(1, 'Customer name is required.').max(200),
  phone: z.string().trim().min(7, 'Valid phone number is required.').max(30),
  email: z.string().trim().email('Invalid email format.').optional().or(z.literal('')),
  company: z.string().trim().max(200).optional().default(''),
  businessName: z.string().trim().max(200).optional().default(''),
  location: z.string().trim().max(200).optional().default(''),
  consent: z.boolean().optional().default(true),
  preferredScheme: z.string().trim().max(200).optional().default(''),
  // EMI Calculator fields
  requestedLoanAmount: z.number().finite().positive('Requested loan amount must be greater than 0.'),
  interestRate: z.number().finite().min(0, 'Interest rate cannot be negative.').max(100),
  loanTenure: z.number().finite().positive('Loan tenure must be greater than 0.'),
  tenureUnit: z.enum(['months', 'years']).optional().default('years'),
  monthlyEmi: z.number().finite().min(0),
  totalInterestPayable: z.number().finite().min(0),
  totalRepaymentAmount: z.number().finite().min(0),
  // Business & applicant context
  businessCategory: z.string().trim().max(150).optional().default(''),
  businessStage: z.string().trim().max(150).optional().default(''),
  applicantCategory: z.string().trim().max(150).optional().default(''),
  // Recommended schemes
  recommendedSchemes: z.array(RecommendedSchemeSchema).optional().default([]),
  // Twilio Lookup v2 validation metadata (NOT OTP / identity verification)
  phoneValidationStatus: PhoneValidationStatusEnum.optional().default('unavailable'),
  phoneLineStatus: z.string().trim().max(80).optional().nullable(),
  phoneLineType: z.string().trim().max(80).optional().nullable(),
  phoneLookupAt: z.string().trim().optional().nullable(),
  // Timestamp
  submittedAt: z.string().trim().optional(),
});

export type EmiCalculatorWebhookPayload = z.infer<typeof EmiCalculatorWebhookPayloadSchema>;
export type RecommendedScheme = z.infer<typeof RecommendedSchemeSchema>;

export function extractLast10Digits(phone: string): string {
  return String(phone || '').replace(/[^0-9]/g, '').slice(-10);
}

export function normalizeIndianPhone(phone: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return String(phone || '').trim();
}

export function buildEmiExternalLeadId(payload: {
  externalLeadId?: string;
  eventId?: string;
  phone: string;
  requestedLoanAmount: number;
  interestRate: number;
  loanTenure: number;
  tenureUnit?: string;
}): string {
  if (payload.externalLeadId && payload.externalLeadId.trim()) {
    return payload.externalLeadId.trim();
  }
  const cleanPhone = extractLast10Digits(payload.phone);
  const unit = payload.tenureUnit || 'years';
  return `EMI_${cleanPhone}_${Math.round(payload.requestedLoanAmount)}_${payload.interestRate}_${payload.loanTenure}${unit[0]}`;
}

export function buildEmiEventId(payload: EmiCalculatorWebhookPayload): string {
  if (payload.eventId && payload.eventId.trim()) {
    return payload.eventId.trim();
  }
  const extId = buildEmiExternalLeadId(payload);
  return `emi_calc:${extId}`;
}

export function buildEmiCustomFields(payload: EmiCalculatorWebhookPayload, syncedAtIso: string) {
  const tenureInMonths =
    payload.tenureUnit === 'years'
      ? Math.round(payload.loanTenure * 12)
      : Math.round(payload.loanTenure);

  return {
    sourceSystem: 'emi_calculator',
    emiCalculator: {
      requestedLoanAmount: Math.round(payload.requestedLoanAmount),
      interestRate: payload.interestRate,
      loanTenure: payload.loanTenure,
      tenureUnit: payload.tenureUnit,
      tenureInMonths,
      monthlyEmi: Math.round(payload.monthlyEmi),
      totalInterestPayable: Math.round(payload.totalInterestPayable),
      totalRepaymentAmount: Math.round(payload.totalRepaymentAmount),
      businessCategory: payload.businessCategory || null,
      businessStage: payload.businessStage || null,
      applicantCategory: payload.applicantCategory || null,
      preferredScheme: payload.preferredScheme || null,
      consent: Boolean(payload.consent),
      recommendedSchemes: payload.recommendedSchemes,
      // Twilio Lookup metadata only (no OTP / ownership claim)
      phoneValidationStatus: payload.phoneValidationStatus,
      phoneLineStatus: payload.phoneLineStatus || null,
      phoneLineType: payload.phoneLineType || null,
      phoneLookupAt: payload.phoneLookupAt || null,
      submittedAt: payload.submittedAt || syncedAtIso,
      lastSyncedAt: syncedAtIso,
    },
    phoneValidationStatus: payload.phoneValidationStatus,
    recommendedSchemesCount: payload.recommendedSchemes.length,
    lastSyncedAt: syncedAtIso,
  };
}

export function formatEmiLeadNotes(payload: EmiCalculatorWebhookPayload): string {
  const schemeNames = payload.recommendedSchemes.map((s) => s.schemeName).filter(Boolean);
  const tenureLabel = `${payload.loanTenure} ${payload.tenureUnit}`;
  const businessName = payload.businessName || payload.company;

  return [
    `[EMI Calculator Lead - Phone Lookup: ${payload.phoneValidationStatus}]`,
    businessName ? `Business: ${businessName}` : null,
    `Requested Loan Amount: ₹${Math.round(payload.requestedLoanAmount).toLocaleString('en-IN')}`,
    `Interest Rate: ${payload.interestRate}% p.a.`,
    `Tenure: ${tenureLabel}`,
    `Monthly EMI: ₹${Math.round(payload.monthlyEmi).toLocaleString('en-IN')}`,
    `Total Interest Payable: ₹${Math.round(payload.totalInterestPayable).toLocaleString('en-IN')}`,
    `Total Repayment Amount: ₹${Math.round(payload.totalRepaymentAmount).toLocaleString('en-IN')}`,
    payload.businessCategory ? `Business Category: ${payload.businessCategory}` : null,
    payload.businessStage ? `Business Stage: ${payload.businessStage}` : null,
    payload.applicantCategory ? `Applicant Category: ${payload.applicantCategory}` : null,
    payload.preferredScheme ? `Preferred Scheme: ${payload.preferredScheme}` : null,
    schemeNames.length > 0 ? `Recommended Schemes: ${schemeNames.join(', ')}` : null,
    payload.phoneLineStatus ? `Twilio Line Status: ${payload.phoneLineStatus}` : null,
    payload.phoneLineType ? `Twilio Line Type: ${payload.phoneLineType}` : null,
    payload.phoneLookupAt ? `Lookup Timestamp: ${payload.phoneLookupAt}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildEmiTags(payload: EmiCalculatorWebhookPayload, existingTags: string[] = []): string[] {
  const schemeTags = payload.recommendedSchemes
    .map((s) => s.schemeCode || s.schemeName)
    .filter(Boolean)
    .slice(0, 5);
  const lookupTag =
    payload.phoneValidationStatus === 'valid_reachable' ? 'Phone Reachable' : 'Lookup Checked';
  const baseTags = [
    'EMI Calculator',
    lookupTag,
    payload.businessCategory,
    payload.applicantCategory,
    ...schemeTags,
  ].filter(Boolean) as string[];

  return Array.from(new Set([...existingTags, ...baseTags])).slice(0, 15);
}

export function sanitizeEmiCustomFieldsForMerge(
  existingCustom: unknown,
  incoming: ReturnType<typeof buildEmiCustomFields>
): Record<string, any> {
  const base =
    existingCustom && typeof existingCustom === 'object' && !Array.isArray(existingCustom)
      ? (existingCustom as Record<string, any>)
      : {};
  return {
    ...base,
    ...incoming,
    emiCalculator: {
      ...(base.emiCalculator && typeof base.emiCalculator === 'object' ? base.emiCalculator : {}),
      ...incoming.emiCalculator,
      recommendedSchemes:
        incoming.emiCalculator.recommendedSchemes.length > 0
          ? incoming.emiCalculator.recommendedSchemes
          : Array.isArray(base.emiCalculator?.recommendedSchemes)
            ? base.emiCalculator.recommendedSchemes
            : [],
    },
  };
}
