import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMI_CALCULATOR_SOURCE,
  EmiCalculatorWebhookPayloadSchema,
  buildEmiCustomFields,
  buildEmiEventId,
  buildEmiExternalLeadId,
  buildEmiTags,
  extractLast10Digits,
  formatEmiLeadNotes,
  normalizeIndianPhone,
  sanitizeEmiCustomFieldsForMerge,
} from '../utils/emiLeadIntegration';

const validPayload = {
  name: 'Rohan Sharma',
  phone: '+91 98765 43210',
  email: 'rohan@sharmatraders.in',
  businessName: 'Sharma Traders',
  location: 'Jaipur, Rajasthan',
  consent: true,
  preferredScheme: 'PMMY Mudra Tarun',
  requestedLoanAmount: 1000000,
  interestRate: 12,
  loanTenure: 5,
  tenureUnit: 'years' as const,
  monthlyEmi: 22244,
  totalInterestPayable: 334667,
  totalRepaymentAmount: 1334667,
  businessCategory: 'Trading',
  businessStage: 'Existing',
  applicantCategory: 'General',
  recommendedSchemes: [
    {
      schemeCode: 'MUDRA-TARUN',
      schemeName: 'PMMY Mudra Tarun',
      category: 'Business Loan',
      maxBenefitDisplay: 'Up to ₹10 Lakh',
      interestRateRange: '9% - 14%',
      matchScore: 92,
    },
  ],
  phoneValidationStatus: 'valid_reachable' as const,
  phoneLineStatus: 'reachable',
  phoneLineType: 'mobile',
  phoneLookupAt: '2026-12-19T07:50:00.000Z',
  submittedAt: '2026-12-19T07:50:05.000Z',
};

test('EMI Calculator Integration - Validates complete payload with Twilio Lookup metadata (no OTP)', () => {
  const parsed = EmiCalculatorWebhookPayloadSchema.safeParse(validPayload);
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const customFields = buildEmiCustomFields(parsed.data, '2026-12-19T07:50:10.000Z');
  assert.equal(EMI_CALCULATOR_SOURCE, 'EMI_CALCULATOR');
  assert.equal(customFields.sourceSystem, 'emi_calculator');
  assert.equal(customFields.emiCalculator.requestedLoanAmount, 1000000);
  assert.equal(customFields.emiCalculator.interestRate, 12);
  assert.equal(customFields.emiCalculator.loanTenure, 5);
  assert.equal(customFields.emiCalculator.tenureInMonths, 60);
  assert.equal(customFields.emiCalculator.monthlyEmi, 22244);
  assert.equal(customFields.emiCalculator.totalInterestPayable, 334667);
  assert.equal(customFields.emiCalculator.totalRepaymentAmount, 1334667);
  assert.equal(customFields.emiCalculator.phoneValidationStatus, 'valid_reachable');
  assert.equal(customFields.emiCalculator.phoneLineStatus, 'reachable');
  assert.equal(customFields.emiCalculator.phoneLineType, 'mobile');
  assert.equal(customFields.emiCalculator.phoneLookupAt, '2026-12-19T07:50:00.000Z');
  assert.equal('otpVerificationStatus' in customFields.emiCalculator, false);
});

test('EMI Calculator Integration - Rejects invalid payloads', () => {
  assert.equal(EmiCalculatorWebhookPayloadSchema.safeParse({ ...validPayload, name: '' }).success, false);
  assert.equal(EmiCalculatorWebhookPayloadSchema.safeParse({ ...validPayload, requestedLoanAmount: 0 }).success, false);
  assert.equal(EmiCalculatorWebhookPayloadSchema.safeParse({ ...validPayload, interestRate: -2 }).success, false);
  assert.equal(EmiCalculatorWebhookPayloadSchema.safeParse({ ...validPayload, loanTenure: -1 }).success, false);
});

test('EMI Calculator Integration - Generates deterministic idempotency keys & normalizes phone', () => {
  const parsed = EmiCalculatorWebhookPayloadSchema.parse(validPayload);
  assert.equal(extractLast10Digits('+91 98765 43210'), '9876543210');
  assert.equal(normalizeIndianPhone('9876543210'), '+919876543210');
  assert.equal(buildEmiExternalLeadId(parsed), buildEmiExternalLeadId(parsed));
  assert.equal(buildEmiEventId(parsed), buildEmiEventId(parsed));
});

test('EMI Calculator Integration - Notes, tags, and customFields merge preserve existing CRM data', () => {
  const parsed = EmiCalculatorWebhookPayloadSchema.parse(validPayload);
  const notes = formatEmiLeadNotes(parsed);
  assert.match(notes, /EMI Calculator Lead - Phone Lookup: valid_reachable/);
  assert.match(notes, /Twilio Line Status: reachable/);
  assert.doesNotMatch(notes, /OTP/i);

  const tags = buildEmiTags(parsed, ['VIP', 'Follow Up']);
  assert.ok(tags.includes('VIP'));
  assert.ok(tags.includes('EMI Calculator'));
  assert.ok(tags.includes('Phone Reachable'));
  assert.equal(tags.includes('OTP Verified'), false);

  const incoming = buildEmiCustomFields(parsed, '2026-12-19T07:50:10.000Z');
  const merged = sanitizeEmiCustomFieldsForMerge({ existingKey: 'preserved' }, incoming);
  assert.equal(merged.existingKey, 'preserved');
  assert.equal(merged.emiCalculator.phoneValidationStatus, 'valid_reachable');
});
