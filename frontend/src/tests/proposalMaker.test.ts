import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateProposalTotals,
  calculateServiceLineItem,
  formatProposalCode,
  MAX_DECIMAL_12_2,
  validateProposalLineItem,
} from '../features/proposal-maker/utils/proposalCalculations.ts';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '../..');
const PROPOSAL_MAKER_DIR = path.join(FRONTEND_ROOT, 'src/features/proposal-maker');

test('Proposal line item calculations match backend BigInt parity, overflow checks, and fixed discount validation', () => {
  const gstPctItem = calculateServiceLineItem({
    quantity: 2,
    unitPrice: 10000,
    discountType: 'percentage',
    discountValue: 10,
    taxApplicable: true,
    taxRate: 18,
  });
  assert.equal(gstPctItem.discountAmount, 2000);
  assert.equal(gstPctItem.lineSubtotal, 18000);
  assert.equal(gstPctItem.taxAmount, 3240);
  assert.equal(gstPctItem.lineTotal, 21240);
  assert.equal(gstPctItem.validationError, null);

  // Decimal quantity half-up parity (1.5 x 100.50 with 5% disc + 18% GST -> 168.99)
  const decItem = calculateServiceLineItem({
    quantity: 1.5,
    unitPrice: 100.5,
    discountType: 'percentage',
    discountValue: 5,
    taxApplicable: true,
    taxRate: 18,
  });
  assert.equal(decItem.discountAmount, 7.54);
  assert.equal(decItem.lineSubtotal, 143.21);
  assert.equal(decItem.taxAmount, 25.78);
  assert.equal(decItem.lineTotal, 168.99);

  // Fixed discount > gross reports explicit validationError cleanly (matching backend 400)
  const badFixedErr = validateProposalLineItem(
    {
      quantity: 1,
      unitPrice: 1000,
      discountType: 'fixed',
      discountValue: 1500,
      taxApplicable: true,
      taxRate: 18,
    },
    'DPR'
  );
  assert.ok(badFixedErr && badFixedErr.includes('cannot exceed'));

  // Overflow beyond DECIMAL(12,2) flagged explicitly
  const overflowErr = validateProposalLineItem(
    {
      quantity: 1000,
      unitPrice: 9999999,
      taxApplicable: true,
      taxRate: 18,
    },
    'Enterprise'
  );
  assert.ok(overflowErr && overflowErr.includes('currency limit'));

  const exemptItem = calculateServiceLineItem({
    quantity: 1,
    unitPrice: 5000,
    discountType: 'percentage',
    discountValue: 0,
    taxApplicable: false,
    taxRate: 18,
  });

  const totals = calculateProposalTotals([gstPctItem, exemptItem]);
  assert.equal(totals.subtotal, 25000);
  assert.equal(totals.totalDiscount, 2000);
  assert.equal(totals.taxableAmount, 23000);
  assert.equal(totals.totalTax, 3240);
  assert.equal(totals.grandTotal, 26240);
  assert.equal(totals.overflowError, null);

  const overflowTotals = calculateProposalTotals([
    {
      quantity: 1,
      unitPrice: MAX_DECIMAL_12_2,
      discountAmount: 0,
      lineSubtotal: MAX_DECIMAL_12_2,
      taxAmount: 100,
      lineTotal: MAX_DECIMAL_12_2 + 100,
    },
  ]);
  assert.ok(overflowTotals.overflowError);
});

test('Proposal numbering formatter resolves prefix, year, and padded sequence tokens', () => {
  assert.equal(
    formatProposalCode('AV-PROP', '{PREFIX}-{YYYY}-{SEQ}', 7, 2026),
    'AV-PROP-2026-0007'
  );
  assert.equal(
    formatProposalCode('CRM', '{PREFIX}/{YY}/{SEQ}', 42, 2026),
    'CRM/26/0042'
  );
});

test('Phase 2.6 Proposal Maker preserves API wiring, requires revision changeReason, and has zero localStorage persistence', () => {
  const storePath = path.join(PROPOSAL_MAKER_DIR, 'store/proposalMakerStore.ts');
  assert.equal(fs.existsSync(storePath), false);

  const createSrc = fs.readFileSync(
    path.join(PROPOSAL_MAKER_DIR, 'pages/CreateProposalPage.tsx'),
    'utf8'
  );
  assert.ok(createSrc.includes('validateProposalLineItem'));
  assert.ok(createSrc.includes('changeReason.trim().length < 3'));

  const allSrc = fs.readFileSync(
    path.join(PROPOSAL_MAKER_DIR, 'pages/AllProposalsPage.tsx'),
    'utf8'
  );
  assert.ok(allSrc.includes('reopenDraftMutation'));
  assert.ok(allSrc.includes("transitionStatus(id, 'draft')"));
});

test('Sidebar, routes, templates, and service categories remain intact without touching Quotations', () => {
  const layoutSrc = fs.readFileSync(
    path.join(FRONTEND_ROOT, 'src/layouts/DashboardLayout.tsx'),
    'utf8'
  );
  assert.ok(layoutSrc.includes("name: 'Proposal Maker'"));
  assert.ok(layoutSrc.includes("path: '/proposal-maker'"));
  assert.ok(layoutSrc.includes("name: 'Quotations'"));
  assert.ok(layoutSrc.includes("path: '/accounting/quotations'"));

  const appSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('path="/proposal-maker"'));
  assert.ok(appSrc.includes('path="/accounting/quotations"'));
});
