import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicProposalPayload,
  createProposalShareLinkService,
  resolvePublicProposalByTokenService,
  revokeProposalShareLinkService,
} from '../services/proposalShare.service';
import { generateServerProposalPdfBuffer } from '../services/proposalPdf.service';
import { dispatchProposalMessageService } from '../services/proposalMessaging.service';
import {
  createProposalFollowUpService,
  getProposalAnalyticsService,
  listProposalFollowUpsService,
  listProposalNotificationsService,
  markProposalNotificationReadService,
  updateProposalFollowUpService,
  upsertProposalNegotiationService,
} from '../services/proposalExtended.service';
import { hashPublicShareToken } from '../utils/proposalSecurity';

function createPhase6MockDb() {
  let idSeq = 1;
  const nextId = (p: string) => `${p}-${idSeq++}`;

  const state = {
    proposals: [
      {
        id: 'prop-1',
        organizationId: 'org-a',
        proposalNumber: 'AV-PROP-2026-0001',
        title: 'MSME & DPR Proposal',
        clientName: 'NexaTech Pvt Ltd',
        createdById: 'user-sales-a',
        assignedSalespersonId: 'user-sales-a',
        status: 'sent',
        currentVersion: 1,
        grandTotal: 26550,
        deletedAt: null,
        proposalDate: new Date('2026-12-01'),
        lineItems: [{ category: 'MSME Registration', lineTotal: 26550 }],
      },
      {
        id: 'prop-b',
        organizationId: 'org-b',
        proposalNumber: 'AV-PROP-2026-0001',
        title: 'Org B Private',
        clientName: 'Beta Corp',
        createdById: 'user-sales-b',
        assignedSalespersonId: 'user-sales-b',
        status: 'accepted',
        currentVersion: 1,
        grandTotal: 50000,
        deletedAt: null,
        proposalDate: new Date('2026-12-05'),
        lineItems: [{ category: 'Fundraising', lineTotal: 50000 }],
      },
    ] as any[],
    versions: [
      {
        id: 'ver-1',
        proposalId: 'prop-1',
        versionNumber: 1,
        snapshotData: {
          id: 'internal-secret-id',
          organizationId: 'org-a',
          createdById: 'user-sales-a',
          internalNotes: 'SECRET INTERNAL MARGIN NOTE',
          approvals: [{ reviewerId: 'mgr-1', notes: 'CONFIDENTIAL' }],
          proposalNumber: 'AV-PROP-2026-0001',
          title: 'MSME & DPR Proposal',
          status: 'sent',
          clientName: 'NexaTech Pvt Ltd',
          proposalDate: '2026-12-01',
          validUntil: '2026-12-31',
          executiveSummary: 'Structured compliance package.',
          scopeOfWork: 'Udyam + DPR',
          subtotal: 25000,
          totalDiscount: 2500,
          totalTax: 4050,
          grandTotal: 26550,
          currency: 'INR',
          lineItems: [
            {
              name: 'MSME Filing',
              category: 'MSME Registration',
              description: 'Filing',
              quantity: 1,
              unitPrice: 25000,
              discountType: 'percentage',
              discountValue: 10,
              discountAmount: 2500,
              taxApplicable: true,
              taxRate: 18,
              taxAmount: 4050,
              lineSubtotal: 22500,
              lineTotal: 26550,
            },
          ],
        },
      },
    ] as any[],
    shareLinks: [] as any[],
    followUps: [] as any[],
    negotiations: [] as any[],
    notifications: [
      {
        id: 'ntf-1',
        organizationId: 'org-a',
        category: 'approval',
        title: 'Pending review',
        message: 'Check proposal',
        isRead: false,
        createdAt: new Date(),
      },
    ] as any[],
    dispatchLogs: [] as any[],
  };

  const db: any = {
    state,
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(db),
    proposal: {
      findFirst: async ({ where }: any) =>
        state.proposals.find(
          (p) =>
            (!where.id || p.id === where.id) &&
            (!where.organizationId || p.organizationId === where.organizationId) &&
            (where.deletedAt === null ? p.deletedAt === null : true)
        ) || null,
      findMany: async ({ where }: any) =>
        state.proposals.filter(
          (p) =>
            p.organizationId === where.organizationId &&
            (where.deletedAt === null ? p.deletedAt === null : true)
        ),
    },
    proposalVersion: {
      findUnique: async ({ where }: any) =>
        state.versions.find(
          (v) =>
            v.proposalId === where.proposalId_versionNumber.proposalId &&
            v.versionNumber === where.proposalId_versionNumber.versionNumber
        ) || null,
    },
    proposalShareLink: {
      create: async ({ data }: any) => {
        const rec = {
          id: nextId('lnk'),
          viewCount: 0,
          downloadCount: 0,
          accessLog: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        state.shareLinks.push(rec);
        return rec;
      },
      findUnique: async ({ where }: any) => {
        const rec = state.shareLinks.find((l) => l.tokenHash === where.tokenHash);
        if (!rec) return null;
        return {
          ...rec,
          proposal: state.proposals.find((p) => p.id === rec.proposalId) || null,
        };
      },
      findFirst: async ({ where }: any) => {
        const rec = state.shareLinks.find(
          (l) => l.id === where.id && l.organizationId === where.organizationId
        );
        if (!rec) return null;
        return {
          ...rec,
          proposal: state.proposals.find((p) => p.id === rec.proposalId) || null,
        };
      },
      update: async ({ where, data }: any) => {
        const rec = state.shareLinks.find((l) => l.id === where.id);
        if (data.viewCount?.increment) {
          rec.viewCount += data.viewCount.increment;
        }
        const { viewCount: _vc, ...rest } = data;
        Object.assign(rec, rest, { updatedAt: new Date() });
        return rec;
      },
    },
    proposalFollowUp: {
      findMany: async ({ where }: any) =>
        state.followUps.filter((f) => f.organizationId === where.organizationId),
      findFirst: async ({ where }: any) =>
        state.followUps.find(
          (f) => f.id === where.id && f.organizationId === where.organizationId
        ) || null,
      create: async ({ data }: any) => {
        const rec = { id: nextId('fu'), ...data, createdAt: new Date(), updatedAt: new Date() };
        state.followUps.push(rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const rec = state.followUps.find((f) => f.id === where.id);
        Object.assign(rec, data, { updatedAt: new Date() });
        return rec;
      },
    },
    proposalNegotiation: {
      findUnique: async ({ where }: any) =>
        state.negotiations.find((n) => n.proposalId === where.proposalId) || null,
      upsert: async ({ where, create, update }: any) => {
        const existing = state.negotiations.find((n) => n.proposalId === where.proposalId);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const rec = { id: nextId('neg'), ...create, createdAt: new Date(), updatedAt: new Date() };
        state.negotiations.push(rec);
        return rec;
      },
    },
    proposalNotification: {
      findMany: async ({ where }: any) =>
        state.notifications.filter((n) => n.organizationId === where.organizationId),
      findFirst: async ({ where }: any) =>
        state.notifications.find(
          (n) => n.id === where.id && n.organizationId === where.organizationId
        ) || null,
      update: async ({ where, data }: any) => {
        const rec = state.notifications.find((n) => n.id === where.id);
        Object.assign(rec, data);
        return rec;
      },
    },
    proposalDispatchLog: {
      findUnique: async ({ where }: any) =>
        state.dispatchLogs.find((d) => d.idempotencyKey === where.idempotencyKey) || null,
      create: async ({ data }: any) => {
        const rec = { id: nextId('dsp'), ...data, createdAt: new Date(), updatedAt: new Date() };
        state.dispatchLogs.push(rec);
        return rec;
      },
    },
  };

  return db;
}

const salesA = { userId: 'user-sales-a', organizationId: 'org-a', userRole: 'Sale Executive' };
const salesB = { userId: 'user-sales-b', organizationId: 'org-b', userRole: 'Sale Executive' };

test('Phase 6 Public Share Links - Stores SHA-256 hash only, strips internal fields, revokes cleanly', async () => {
  const db = createPhase6MockDb();
  const created = await createProposalShareLinkService(
    salesA,
    'prop-1',
    { versionNumber: 1, expiresInDays: 7 },
    db
  );
  assert.equal(created.rawToken.length, 64);

  // Stored row contains ONLY SHA-256 hash, never raw token
  const stored = db.state.shareLinks[0];
  assert.equal(stored.tokenHash, hashPublicShareToken(created.rawToken));
  assert.notEqual(stored.tokenHash, created.rawToken);

  // Cross-org revoke rejected
  await assert.rejects(
    () => revokeProposalShareLinkService(salesB, created.id, db),
    /Share link not found/
  );

  // Public payload exposes ZERO internal IDs, internal notes, or approvals
  const pub = await resolvePublicProposalByTokenService(created.rawToken, db);
  assert.equal(pub.proposalNumber, 'AV-PROP-2026-0001');
  assert.equal(pub.grandTotal, 26550);
  assert.equal('organizationId' in (pub as any), false);
  assert.equal('internalNotes' in (pub as any), false);
  assert.equal('approvals' in (pub as any), false);
  assert.equal('createdById' in (pub as any), false);
  assert.equal(stored.viewCount, 1);

  // Revoke blocks subsequent public access
  await revokeProposalShareLinkService(salesA, created.id, db);
  await assert.rejects(
    () => resolvePublicProposalByTokenService(created.rawToken, db),
    /revoked/
  );

  // Helper safety check
  const direct = buildPublicProposalPayload(db.state.versions[0].snapshotData, new Date(), 1);
  assert.equal('id' in (direct as any), false);
});

test('Phase 6 Server PDF Generator - Produces valid PDF 1.4 binary from immutable snapshot', () => {
  const db = createPhase6MockDb();
  const pdf = generateServerProposalPdfBuffer({
    ...db.state.versions[0].snapshotData,
    versionNumber: 1,
  });
  const text = pdf.buffer.toString('utf8');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('AV-PROP-2026-0001'));
  assert.ok(text.includes('Rs. 26,550.00'));
  assert.equal(pdf.fileName, 'AV-PROP-2026-0001_v1.pdf');
});

test('Phase 6 Messaging Dry-Run & Idempotency - Blocks duplicate dispatch and invalid recipients', async () => {
  const db = createPhase6MockDb();
  await assert.rejects(
    () =>
      dispatchProposalMessageService(
        salesA,
        'prop-1',
        {
          channel: 'email',
          recipient: 'bad-email',
          message: 'Please review proposal.',
          idempotencyKey: 'idem-key-0001',
        },
        db
      ),
    /Invalid recipient email/
  );

  const sent = await dispatchProposalMessageService(
    salesA,
    'prop-1',
    {
      channel: 'email',
      recipient: 'client@example.com',
      subject: 'Your Proposal',
      message: 'Please review attached proposal link.',
      idempotencyKey: 'idem-key-0002',
    },
    db
  );
  assert.equal(sent.status, 'queued_dry_run');

  // Duplicate idempotencyKey rejected
  await assert.rejects(
    () =>
      dispatchProposalMessageService(
        salesA,
        'prop-1',
        {
          channel: 'email',
          recipient: 'client@example.com',
          subject: 'Your Proposal',
          message: 'Duplicate attempt.',
          idempotencyKey: 'idem-key-0002',
        },
        db
      ),
    /already been processed/
  );
});

test('Phase 6 Follow-Ups, Negotiations, Notifications & Org-Scoped Analytics', async () => {
  const db = createPhase6MockDb();

  const fu = await createProposalFollowUpService(
    salesA,
    {
      proposalId: 'prop-1',
      dueDate: '2026-12-25',
      priority: 'high',
      notes: 'Confirm signing date',
    },
    db
  );
  assert.equal((await listProposalFollowUpsService(salesA, {}, db)).length, 1);
  assert.equal((await listProposalFollowUpsService(salesB, {}, db)).length, 0);

  const done = await updateProposalFollowUpService(salesA, fu.id, { status: 'completed' }, db);
  assert.equal(done.status, 'completed');
  assert.ok(done.completedAt);

  const neg = await upsertProposalNegotiationService(
    salesA,
    'prop-1',
    {
      status: 'open',
      clientRequestedAmount: 24000,
      proposedDiscountPercent: 10,
      revisedAmount: 24500,
      reason: 'Bundle discount request',
      historyEntry: { type: 'client_feedback', note: 'Requested ₹24k target' },
    },
    db
  );
  assert.equal((neg.history as any[]).length, 1);

  const ntfs = await listProposalNotificationsService(salesA, 'all', db);
  assert.equal(ntfs.length, 1);
  const readNtf = await markProposalNotificationReadService(salesA, ntfs[0].id, db);
  assert.equal(readNtf.isRead, true);

  const analyticsA = await getProposalAnalyticsService(salesA, {}, db);
  assert.equal(analyticsA.totalProposals, 1);
  assert.equal(analyticsA.totalValue, 26550);
  const analyticsB = await getProposalAnalyticsService(salesB, {}, db);
  assert.equal(analyticsB.totalProposals, 1);
  assert.equal(analyticsB.totalValue, 50000);
});
