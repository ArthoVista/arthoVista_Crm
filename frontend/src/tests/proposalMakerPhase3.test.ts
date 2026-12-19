import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeDemoAnalytics,
  convertDemoProposalOp,
  createDemoShareLinkOp,
  createDemoState,
  generateSecureShareToken,
  recordDemoClientViewOp,
  resolveDemoPublicProposal,
  revokeDemoShareLinkOp,
  submitDemoAcceptanceOp,
  submitDemoRejectionOp,
  submitDemoRevisionRequestOp,
} from '../features/proposal-maker/demo/proposalDemoStore.ts';
import { generateProposalPdfBytes } from '../features/proposal-maker/utils/proposalPdfGenerator.ts';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '../..');

test('PDF Generator - Produces valid multi-page PDF 1.4 from frozen snapshots with correct totals', () => {
  const state = createDemoState();
  const p1 = state.proposals.find((p) => p.id === 'demo-prop-001')!;
  const v1 = p1.versions.find((v) => v.versionNumber === 1)!;
  const v2 = p1.versions.find((v) => v.versionNumber === 2)!;

  const pdfV1 = generateProposalPdfBytes(v1, { isDemoMode: true });
  const pdfV2 = generateProposalPdfBytes(v2, { isDemoMode: true });

  const textV1 = new TextDecoder().decode(pdfV1.bytes);
  const textV2 = new TextDecoder().decode(pdfV2.bytes);

  assert.ok(textV1.startsWith('%PDF-1.4'));
  assert.ok(textV1.trimEnd().endsWith('%%EOF'));
  assert.ok(pdfV1.pageCount >= 2, 'PDF must include cover page + content page(s)');
  assert.equal(pdfV1.fileName, 'AV-DEMO-2026-001_v1.pdf');
  assert.equal(pdfV2.fileName, 'AV-DEMO-2026-001_v2.pdf');

  // Snapshot immutability: v1 PDF reflects v1 total and does not include v2 CGTMSE addition
  assert.ok(textV1.includes('Rs. 24,957.00'));
  assert.equal(textV1.includes('CGTMSE'), false);
  assert.ok(textV2.includes('CGTMSE'));
  assert.ok(textV2.includes('Page 2 of'));
});

test('Share Links & Public Viewer - Cryptographic tokens, valid, invalid, revoked, and expired states', () => {
  const t1 = generateSecureShareToken();
  const t2 = generateSecureShareToken();
  assert.equal(t1.length, 64);
  assert.notEqual(t1, t2);

  let state = createDemoState();
  const futureExp = new Date(Date.now() + 7 * 86400000).toISOString();
  const created = createDemoShareLinkOp(state, 'demo-prop-003', 1, futureExp, 'Riya Sharma');
  state = created.state;

  // Valid token
  const validRes = resolveDemoPublicProposal(state, created.link.token);
  assert.equal(validRes.status, 'valid');
  assert.equal(validRes.snapshot?.proposalNumber, 'AV-DEMO-2026-003');
  assert.equal('organizationId' in (validRes.shareLink || {}), false);

  // Invalid token
  assert.equal(resolveDemoPublicProposal(state, 'invalid-token-1234567890').status, 'invalid');

  // Expired token
  const expiredToken = state.shareLinks.find((l) => l.status === 'expired')!.token;
  assert.equal(resolveDemoPublicProposal(state, expiredToken).status, 'expired');

  // Revoked token
  state = revokeDemoShareLinkOp(state, created.link.token, 'Riya Sharma');
  assert.equal(resolveDemoPublicProposal(state, created.link.token).status, 'revoked');
});

test('Client Actions - View tracking, accept, reject, request changes, and duplicate prevention', () => {
  let state = createDemoState();
  const futureExp = new Date(Date.now() + 14 * 86400000).toISOString();
  const { state: s1, link } = createDemoShareLinkOp(
    state,
    'demo-prop-003',
    1,
    futureExp,
    'Riya Sharma'
  );
  state = recordDemoClientViewOp(s1, link.token);
  assert.equal(
    state.proposals.find((p) => p.id === 'demo-prop-003')!.status,
    'viewed'
  );

  // Request changes
  state = submitDemoRevisionRequestOp(state, link.token, {
    clientName: 'Rohan Deshmukh',
    category: 'pricing',
    comments: 'Please split payment into 3 milestones.',
  });
  assert.equal(
    state.proposals.find((p) => p.id === 'demo-prop-003')!.revisionRequests.length,
    1
  );

  // Accept proposal
  state = submitDemoAcceptanceOp(state, link.token, {
    clientName: 'Rohan Deshmukh',
    designation: 'Director',
    companyName: 'AgroNova Biotech Pvt. Ltd.',
    confirmed: true,
    note: 'Ready to begin.',
  });
  const acceptedProp = state.proposals.find((p) => p.id === 'demo-prop-003')!;
  assert.equal(acceptedProp.status, 'accepted');
  assert.equal(acceptedProp.acceptance?.simulatedLabel, true);

  // Duplicate accept/reject blocked
  assert.throws(
    () =>
      submitDemoAcceptanceOp(state, link.token, {
        clientName: 'Rohan',
        designation: 'Director',
        companyName: 'AgroNova',
        confirmed: true,
      }),
    /already been accepted/
  );
  assert.throws(
    () =>
      submitDemoRejectionOp(state, link.token, {
        clientName: 'Rohan',
        reason: 'Changed mind',
      }),
    /already been accepted/
  );

  // Separate rejection flow on demo-prop-001
  const activeLink1 = state.shareLinks.find(
    (l) => l.proposalRef === 'AV-DEMO-2026-001' && l.status === 'active'
  )!;
  state = submitDemoRejectionOp(state, activeLink1.token, {
    clientName: 'Aarav Mehta',
    reason: 'Budget hold',
    comments: 'Revisit Q2',
  });
  assert.equal(
    state.proposals.find((p) => p.id === 'demo-prop-001')!.status,
    'rejected'
  );
});

test('CRM Conversion & Analytics - Converts accepted proposal once and computes funnel metrics', () => {
  let state = createDemoState();

  // Cannot convert non-accepted proposal
  assert.throws(
    () => convertDemoProposalOp(state, 'demo-prop-003', 'quotation', 'Riya Sharma'),
    /Only accepted proposals/
  );

  // Convert accepted demo-prop-002 to Quotation
  const { state: sAfter, conversion } = convertDemoProposalOp(
    state,
    'demo-prop-002',
    'quotation',
    'Arjun Verma'
  );
  state = sAfter;
  assert.equal(conversion.referenceCode, 'QT-DEMO-0001');
  assert.equal(conversion.proposalNumber, 'AV-DEMO-2026-002');

  // Duplicate conversion prevented
  assert.throws(
    () => convertDemoProposalOp(state, 'demo-prop-002', 'deal', 'Arjun Verma'),
    /already been converted/
  );

  const analytics = computeDemoAnalytics(state);
  assert.equal(analytics.counts.total, 4);
  assert.equal(analytics.counts.accepted, 1);
  assert.equal(analytics.counts.rejected, 1);
  assert.equal(analytics.conversionRate, 50);
  assert.ok(analytics.acceptedValue > 0);
  assert.equal(analytics.funnel.length, 4);
});

test('Routes Regression - Public viewer outside DashboardLayout, Demo Studio wired, Quotations untouched', () => {
  const appSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/App.tsx'), 'utf8');
  const publicIdx = appSrc.indexOf('path="/public/proposal/:token"');
  const dashIdx = appSrc.indexOf('<Route element={<DashboardLayout />}>');
  assert.ok(publicIdx > -1 && publicIdx < dashIdx, 'Public viewer must live outside DashboardLayout');
  assert.ok(appSrc.includes('path="demo"'));
  assert.ok(appSrc.includes('path="/accounting/quotations"'));
});
