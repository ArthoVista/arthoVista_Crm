import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertApiModeExplicitlyEnabled,
  getProposalModeConfig,
  resolveProposalDataMode,
} from '../features/proposal-maker/config/proposalMode.ts';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '../..');
const PROPOSAL_MAKER_DIR = path.join(FRONTEND_ROOT, 'src/features/proposal-maker');

test('Phase 5 Mode Separation - Defaults to demo mode and never silently switches', () => {
  assert.equal(resolveProposalDataMode(undefined), 'demo');
  assert.equal(resolveProposalDataMode(''), 'demo');
  assert.equal(resolveProposalDataMode('unknown'), 'demo');
  assert.equal(resolveProposalDataMode('demo'), 'demo');
  assert.equal(resolveProposalDataMode('api'), 'api');
  assert.equal(resolveProposalDataMode('production'), 'api');

  const demoCfg = getProposalModeConfig('demo');
  assert.equal(demoCfg.isDemoMode, true);
  assert.equal(demoCfg.isProductionApiEnabled, false);
  assert.throws(() => assertApiModeExplicitlyEnabled('demo'), /blocked while Proposal Maker is in Demo Mode/);

  const apiCfg = getProposalModeConfig('api');
  assert.equal(apiCfg.isDemoMode, false);
  assert.equal(apiCfg.isProductionApiEnabled, true);
  assert.doesNotThrow(() => assertApiModeExplicitlyEnabled('api'));
});

test('Phase 5 Security & Hardening - Public viewer isolation, ErrorBoundary, and PDF Blob cleanup', () => {
  const publicSrc = fs.readFileSync(
    path.join(PROPOSAL_MAKER_DIR, 'pages/PublicProposalPage.tsx'),
    'utf8'
  );
  assert.equal(publicSrc.includes('proposalMakerApi'), false, 'Public viewer must not import authenticated API adapter');
  assert.equal(publicSrc.includes('useAuthStore'), false, 'Public viewer must not depend on CRM auth store');
  assert.equal(publicSrc.includes('DashboardLayout'), false, 'Public viewer must not mount CRM layout');

  const layoutSrc = fs.readFileSync(
    path.join(PROPOSAL_MAKER_DIR, 'components/ProposalWorkspaceLayout.tsx'),
    'utf8'
  );
  assert.ok(layoutSrc.includes('ProposalErrorBoundary'), 'Workspace must wrap routes in ErrorBoundary');

  const pdfPreviewSrc = fs.readFileSync(
    path.join(PROPOSAL_MAKER_DIR, 'components/ProposalPDFPreview.tsx'),
    'utf8'
  );
  assert.ok(pdfPreviewSrc.includes('URL.revokeObjectURL'), 'PDF preview must revoke object URLs to prevent memory leaks');
});
