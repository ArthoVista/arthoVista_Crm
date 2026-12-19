import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPublicShareToken,
  resolveCorrelationId,
  sanitizeLogMetadata,
  verifyPublicShareTokenHash,
} from '../utils/proposalSecurity';
import {
  calculateProposalLineItem,
  MAX_DECIMAL_12_2,
  ProposalFinancialValidationError,
} from '../services/proposalFinancial.service';
import {
  canTransitionProposalStatus,
  type ProposalLifecycleStatus,
} from '../services/proposalWorkflow.service';

test('Phase 5 Security - Public share token hashing uses SHA-256 and constant-time verify', () => {
  const raw = 'a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00';
  const digest = hashPublicShareToken(raw);
  assert.equal(digest.length, 64);
  assert.notEqual(digest, raw);
  assert.equal(verifyPublicShareTokenHash(raw, digest), true);
  assert.equal(verifyPublicShareTokenHash(`${raw}x`, digest), false);
  assert.equal(verifyPublicShareTokenHash(raw, 'invalid-hash'), false);
  assert.equal(verifyPublicShareTokenHash('', digest), false);
});

test('Phase 5 Observability - Log sanitizer redacts tokens, passwords, and PII keys', () => {
  const safe = sanitizeLogMetadata({
    proposalNumber: 'AV-PROP-2026-0001',
    password: 'secret-value',
    accessToken: 'jwt-abc',
    rawToken: 'raw-share-tok',
    nested: {
      authorization: 'Bearer xyz',
      pan: 'ABCDE1234F',
      aadhaar: '123456789012',
      status: 'sent',
    },
  });
  assert.equal(safe.proposalNumber, 'AV-PROP-2026-0001');
  assert.equal(safe.password, '[REDACTED]');
  assert.equal(safe.accessToken, '[REDACTED]');
  assert.equal(safe.rawToken, '[REDACTED]');
  assert.equal((safe.nested as any).authorization, '[REDACTED]');
  assert.equal((safe.nested as any).pan, '[REDACTED]');
  assert.equal((safe.nested as any).aadhaar, '[REDACTED]');
  assert.equal((safe.nested as any).status, 'sent');
});

test('Phase 5 Observability - Correlation ID validates safe headers and rejects injection', () => {
  assert.equal(resolveCorrelationId('req_12345678-abcd'), 'req_12345678-abcd');
  const generated = resolveCorrelationId('bad\nheader\rinjection');
  assert.match(generated, /^[0-9a-f-]{36}$/i);
  const generated2 = resolveCorrelationId('x'.repeat(200));
  assert.match(generated2, /^[0-9a-f-]{36}$/i);
});

test('Phase 5 Financial Edge Cases - Tiny decimals, 100% discount, 0% GST, and overflow', () => {
  const tiny = calculateProposalLineItem({
    name: 'Micro Unit',
    quantity: 0.01,
    unitPrice: 0.01,
    taxApplicable: false,
  });
  assert.equal(tiny.lineTotal, 0);

  const fullDisc = calculateProposalLineItem({
    name: 'Complimentary 100% Discount',
    quantity: 2,
    unitPrice: 5000,
    discountType: 'percentage',
    discountValue: 100,
    taxApplicable: true,
    taxRate: 18,
  });
  assert.equal(fullDisc.discountAmount, 10000);
  assert.equal(fullDisc.taxAmount, 0);
  assert.equal(fullDisc.lineTotal, 0);

  const maxExact = calculateProposalLineItem({
    name: 'Max Limit',
    quantity: 1,
    unitPrice: MAX_DECIMAL_12_2,
    taxApplicable: false,
  });
  assert.equal(maxExact.lineTotal, MAX_DECIMAL_12_2);

  assert.throws(
    () =>
      calculateProposalLineItem({
        name: 'Tax pushes over limit',
        quantity: 1,
        unitPrice: MAX_DECIMAL_12_2,
        taxApplicable: true,
        taxRate: 18,
      }),
    ProposalFinancialValidationError
  );
});

test('Phase 5 Workflow - Exhaustive matrix of valid & invalid status transitions', () => {
  const ALL: ProposalLifecycleStatus[] = [
    'draft',
    'pending_approval',
    'approved',
    'sent',
    'viewed',
    'accepted',
    'rejected',
    'expired',
    'cancelled',
  ];
  const EXPECTED: Record<ProposalLifecycleStatus, ProposalLifecycleStatus[]> = {
    draft: ['pending_approval', 'cancelled'],
    pending_approval: ['approved', 'rejected', 'cancelled'],
    approved: ['sent', 'cancelled'],
    sent: ['viewed', 'accepted', 'rejected', 'expired', 'cancelled'],
    viewed: ['accepted', 'rejected', 'expired', 'cancelled'],
    rejected: ['draft', 'cancelled'],
    accepted: [],
    expired: [],
    cancelled: [],
  };

  for (const from of ALL) {
    for (const to of ALL) {
      assert.equal(
        canTransitionProposalStatus(from, to),
        EXPECTED[from].includes(to),
        `Transition mismatch for ${from} -> ${to}`
      );
    }
  }
});
