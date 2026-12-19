import test from 'node:test';
import assert from 'node:assert/strict';
import { isCorsOriginAllowed } from '../config/cors';
import {
  calculateProposalFinancials,
  calculateProposalLineItem,
  MAX_DECIMAL_12_2,
  ProposalFinancialValidationError,
  round2,
} from '../services/proposalFinancial.service';
import {
  allocateProposalNumberTx,
  formatProposalNumberString,
} from '../services/proposalNumbering.service';
import {
  assertApprovalDecisionAllowed,
  assertValidProposalTransition,
  buildProposalSnapshotData,
  evaluateProposalPermissions,
  ProposalWorkflowError,
} from '../services/proposalWorkflow.service';
import {
  createProposalService,
  createProposalServiceCatalogItem,
  decideProposalApprovalService,
  deleteProposalService,
  duplicateProposalService,
  getProposalByIdService,
  getProposalSettingsService,
  listProposalApprovalsService,
  listProposalsService,
  listProposalVersionsService,
  submitProposalForApprovalService,
  transitionProposalStatusService,
  updateProposalService,
  updateProposalServiceCatalogItem,
  upsertProposalSettingsService,
  type ProposalActorContext,
} from '../services/proposalMaker.service';
import {
  createProposalSchema,
  listProposalsQuerySchema,
  updateProposalSettingsSchema,
} from '../validators/proposalMaker.validator';

// -------------------------------------------------------------
// In-Memory Atomic Transactional Prisma Mock for Zero-DB Testing
// -------------------------------------------------------------
function createInMemoryProposalDb() {
  let seqId = 1;
  const nextId = (prefix: string) => `${prefix}-${seqId++}`;

  const state = {
    organizations: [
      {
        id: 'org-a',
        name: 'ArthoVista Alpha',
        logoUrl: '/logo.png',
        email: 'alpha@arthovista.com',
        phone: '+91 98100 11111',
        website: 'https://arthovista.com',
        gstin: '09AAACA1111A1Z1',
      },
      {
        id: 'org-b',
        name: 'ArthoVista Beta',
        logoUrl: '/logo.png',
        email: 'beta@arthovista.com',
        phone: '+91 98100 22222',
        website: null,
        gstin: null,
      },
    ],
    users: [
      { id: 'user-sales-a', firstName: 'Riya', lastName: 'Sharma', email: 'riya@alpha.com', status: 'active' },
      { id: 'user-sales-a2', firstName: 'Neha', lastName: 'Rep', email: 'neha@alpha.com', status: 'active' },
      { id: 'user-emp-a', firstName: 'Amit', lastName: 'Emp', email: 'amit@alpha.com', status: 'active' },
      { id: 'user-tl-a', firstName: 'Sonia', lastName: 'TL', email: 'sonia@alpha.com', status: 'active' },
      { id: 'user-fin-a', firstName: 'Kunal', lastName: 'Fin', email: 'kunal@alpha.com', status: 'active' },
      { id: 'user-op-a', firstName: 'Deepak', lastName: 'Ops', email: 'deepak@alpha.com', status: 'active' },
      { id: 'user-mgr-a', firstName: 'Vikram', lastName: 'Manager', email: 'vikram@alpha.com', status: 'active' },
      { id: 'user-mgr-a2', firstName: 'Ananya', lastName: 'Admin', email: 'ananya@alpha.com', status: 'active' },
      { id: 'user-inactive-a', firstName: 'Old', lastName: 'User', email: 'old@alpha.com', status: 'inactive' },
      { id: 'user-sales-b', firstName: 'Karan', lastName: 'Beta', email: 'karan@beta.com', status: 'active' },
    ],
    roles: [
      { id: 'role-sales', name: 'Sale Executive' },
      { id: 'role-emp', name: 'Employee' },
      { id: 'role-tl', name: 'Team Leader' },
      { id: 'role-fin', name: 'Finance' },
      { id: 'role-op', name: 'Operation' },
      { id: 'role-mgr', name: 'Manager' },
      { id: 'role-adm', name: 'Admin' },
    ],
    userOrgRoles: [
      { id: 'uor-1', userId: 'user-sales-a', organizationId: 'org-a', roleId: 'role-sales' },
      { id: 'uor-2', userId: 'user-sales-a2', organizationId: 'org-a', roleId: 'role-sales' },
      { id: 'uor-3', userId: 'user-emp-a', organizationId: 'org-a', roleId: 'role-emp' },
      { id: 'uor-4', userId: 'user-tl-a', organizationId: 'org-a', roleId: 'role-tl' },
      { id: 'uor-5', userId: 'user-fin-a', organizationId: 'org-a', roleId: 'role-fin' },
      { id: 'uor-6', userId: 'user-op-a', organizationId: 'org-a', roleId: 'role-op' },
      { id: 'uor-7', userId: 'user-mgr-a', organizationId: 'org-a', roleId: 'role-mgr' },
      { id: 'uor-8', userId: 'user-mgr-a2', organizationId: 'org-a', roleId: 'role-adm' },
      { id: 'uor-9', userId: 'user-inactive-a', organizationId: 'org-a', roleId: 'role-mgr' },
      { id: 'uor-10', userId: 'user-sales-b', organizationId: 'org-b', roleId: 'role-sales' },
    ],
    leads: [
      {
        id: 'lead-a',
        organizationId: 'org-a',
        leadId: 'LD-1001',
        name: 'Aarav Mehta',
        company: 'NexaTech',
        isDeleted: false,
      },
      {
        id: 'lead-b',
        organizationId: 'org-b',
        leadId: 'LD-2001',
        name: 'Other Org Lead',
        company: 'BetaCo',
        isDeleted: false,
      },
    ],
    services: [] as any[],
    templates: [] as any[],
    proposals: [] as any[],
    lineItems: [] as any[],
    approvals: [] as any[],
    versions: [] as any[],
    settings: [] as any[],
    sequences: [] as Array<{ organizationId: string; year: number; lastNumber: number }>,
    auditLogs: [] as any[],
  };

  const attachProposalRelations = (p: any) => ({
    ...p,
    lead: state.leads.find((l) => l.id === p.leadId) || null,
    assignedSalesperson:
      state.users.find((u) => u.id === p.assignedSalespersonId) || null,
    createdBy: state.users.find((u) => u.id === p.createdById) || null,
    lineItems: state.lineItems
      .filter((li) => li.proposalId === p.id)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    approvals: state.approvals
      .filter((a) => a.proposalId === p.id)
      .sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime()),
  });

  const matchesProposalWhere = (p: any, where: any): boolean => {
    if (!where || Object.keys(where).length === 0) return true;
    if (where.AND) {
      return where.AND.every((sub: any) => matchesProposalWhere(p, sub));
    }
    if (where.OR) {
      return where.OR.some((sub: any) => matchesProposalWhere(p, sub));
    }
    if (where.id !== undefined && p.id !== where.id) return false;
    if (where.organizationId !== undefined && p.organizationId !== where.organizationId) return false;
    if (where.deletedAt === null && p.deletedAt !== null) return false;
    if (where.createdById !== undefined && p.createdById !== where.createdById) return false;
    if (
      where.assignedSalespersonId !== undefined &&
      p.assignedSalespersonId !== where.assignedSalespersonId
    ) {
      return false;
    }
    if (where.status !== undefined) {
      if (typeof where.status === 'string' && p.status !== where.status) return false;
      if (typeof where.status === 'object' && where.status.in) {
        if (!where.status.in.includes(p.status)) return false;
      }
    }
    return true;
  };

  const db: any = {
    state,
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(db),
    $queryRaw: async (_strings: TemplateStringsArray, ...values: any[]) => {
      const organizationId = values[1];
      const year = Number(values[2]);
      let seq = state.sequences.find(
        (s) => s.organizationId === organizationId && s.year === year
      );
      if (!seq) {
        seq = { organizationId, year, lastNumber: 1 };
        state.sequences.push(seq);
      } else {
        seq.lastNumber += 1;
      }
      return [{ lastNumber: seq.lastNumber }];
    },
    organization: {
      findUnique: async ({ where }: any) =>
        state.organizations.find((o) => o.id === where.id) || null,
    },
    lead: {
      findFirst: async ({ where }: any) =>
        state.leads.find(
          (l) =>
            l.id === where.id &&
            l.organizationId === where.organizationId &&
            (where.isDeleted === undefined || l.isDeleted === where.isDeleted)
        ) || null,
    },
    userOrganizationRole: {
      findFirst: async ({ where }: any) => {
        const uor = state.userOrgRoles.find(
          (u) =>
            u.userId === where.userId && u.organizationId === where.organizationId
        );
        if (!uor) return null;
        return {
          ...uor,
          user: state.users.find((u) => u.id === uor.userId) || null,
          role: state.roles.find((r) => r.id === uor.roleId) || null,
        };
      },
    },
    proposalTemplate: {
      findFirst: async ({ where }: any) =>
        state.templates.find(
          (t) => t.id === where.id && t.organizationId === where.organizationId
        ) || null,
      findMany: async ({ where }: any) =>
        state.templates.filter((t) => t.organizationId === where.organizationId),
    },
    proposalServiceCatalog: {
      count: async ({ where }: any) =>
        state.services.filter(
          (s) =>
            where.id.in.includes(s.id) && s.organizationId === where.organizationId
        ).length,
      findMany: async ({ where }: any) =>
        state.services.filter((s) => s.organizationId === where.organizationId),
      findFirst: async ({ where }: any) =>
        state.services.find(
          (s) => s.id === where.id && s.organizationId === where.organizationId
        ) || null,
      create: async ({ data }: any) => {
        const rec = {
          id: nextId('srv'),
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.services.push(rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const rec = state.services.find((s) => s.id === where.id);
        Object.assign(rec, data, { updatedAt: new Date() });
        return rec;
      },
      delete: async ({ where }: any) => {
        const idx = state.services.findIndex((s) => s.id === where.id);
        const [removed] = state.services.splice(idx, 1);
        return removed;
      },
    },
    proposalSettings: {
      findUnique: async ({ where }: any) =>
        state.settings.find((s) => s.organizationId === where.organizationId) || null,
      upsert: async ({ where, create, update }: any) => {
        const existing = state.settings.find(
          (s) => s.organizationId === where.organizationId
        );
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const rec = {
          id: nextId('set'),
          ...create,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.settings.push(rec);
        return rec;
      },
    },
    proposalLineItem: {
      deleteMany: async ({ where }: any) => {
        state.lineItems = state.lineItems.filter(
          (li) => li.proposalId !== where.proposalId
        );
      },
    },
    proposal: {
      findFirst: async ({ where }: any) => {
        const found = state.proposals.find((p) => matchesProposalWhere(p, where));
        return found ? attachProposalRelations(found) : null;
      },
      findMany: async ({ where }: any) =>
        state.proposals
          .filter((p) => matchesProposalWhere(p, where))
          .map(attachProposalRelations),
      count: async ({ where }: any) =>
        state.proposals.filter((p) => matchesProposalWhere(p, where)).length,
      create: async ({ data }: any) => {
        const { lineItems, ...rest } = data;
        const rec = {
          id: nextId('prop'),
          deletedAt: null,
          ...rest,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.proposals.push(rec);
        if (lineItems?.create) {
          for (const li of lineItems.create) {
            state.lineItems.push({
              id: nextId('li'),
              proposalId: rec.id,
              ...li,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
        }
        return attachProposalRelations(rec);
      },
      update: async ({ where, data }: any) => {
        const { lineItems, ...rest } = data;
        const rec = state.proposals.find((p) => p.id === where.id);
        Object.assign(rec, rest, { updatedAt: new Date() });
        if (lineItems?.create) {
          for (const li of lineItems.create) {
            state.lineItems.push({
              id: nextId('li'),
              proposalId: rec.id,
              ...li,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
        }
        return attachProposalRelations(rec);
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const p of state.proposals) {
          if (matchesProposalWhere(p, where)) {
            Object.assign(p, data, { updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      },
    },
    proposalApproval: {
      count: async ({ where }: any) =>
        state.approvals.filter(
          (a) =>
            (!where.proposalId || a.proposalId === where.proposalId) &&
            (!where.status || a.status === where.status)
        ).length,
      create: async ({ data }: any) => {
        const rec = {
          id: nextId('apr'),
          ...data,
          requestedAt: new Date(),
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.approvals.push(rec);
        return rec;
      },
      findFirst: async ({ where }: any) => {
        const rec = state.approvals.find((a) => a.id === where.id);
        if (!rec) return null;
        const proposal = state.proposals.find((p) => p.id === rec.proposalId);
        if (!proposal || !matchesProposalWhere(proposal, where.proposal)) {
          return null;
        }
        return { ...rec, proposal: attachProposalRelations(proposal) };
      },
      findMany: async ({ where }: any) =>
        state.approvals
          .filter((a) => {
            const p = state.proposals.find((pr) => pr.id === a.proposalId);
            return (
              p &&
              matchesProposalWhere(p, where.proposal) &&
              (!where.status || a.status === where.status)
            );
          })
          .map((a) => {
            const p = state.proposals.find((pr) => pr.id === a.proposalId)!;
            return {
              ...a,
              proposal: attachProposalRelations(p),
              requestedBy: state.users.find((u) => u.id === a.requestedById),
              reviewer: state.users.find((u) => u.id === a.reviewerId) || null,
            };
          }),
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const a of state.approvals) {
          if (
            (!where.id || a.id === where.id) &&
            (!where.proposalId || a.proposalId === where.proposalId) &&
            (!where.status || a.status === where.status)
          ) {
            Object.assign(a, data, { updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      },
    },
    proposalVersion: {
      findUnique: async ({ where }: any) =>
        state.versions.find(
          (v) =>
            v.proposalId === where.proposalId_versionNumber.proposalId &&
            v.versionNumber === where.proposalId_versionNumber.versionNumber
        ) || null,
      findFirst: async ({ where }: any) =>
        state.versions
          .filter((v) => v.proposalId === where.proposalId)
          .sort((a, b) => b.versionNumber - a.versionNumber)[0] || null,
      findMany: async ({ where }: any) =>
        state.versions
          .filter((v) => v.proposalId === where.proposalId)
          .sort((a, b) => b.versionNumber - a.versionNumber),
      create: async ({ data }: any) => {
        const rec = {
          id: nextId('ver'),
          ...data,
          createdAt: new Date(),
        };
        state.versions.push(rec);
        return rec;
      },
    },
    auditLog: {
      create: async ({ data }: any) => {
        const rec = { id: nextId('aud'), ...data, createdAt: new Date() };
        state.auditLogs.push(rec);
        return rec;
      },
      findMany: async ({ where }: any) =>
        state.auditLogs.filter((a) => a.organizationId === where.organizationId),
    },
  };

  return db;
}

// -------------------------------------------------------------
// 1. Financial Engine & Overflow Guards
// -------------------------------------------------------------

test('Financial Engine - Precision, Half-Up Rounding, Discounts, GST & Overflow Rejection', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(1000.005), 1000.01);
  assert.equal(round2(267.005), 267.01);

  const pctLine = calculateProposalLineItem({
    name: 'Advisory Filing',
    quantity: 3,
    unitPrice: 19.99,
    discountType: 'percentage',
    discountValue: 10,
    taxApplicable: true,
    taxRate: 18,
  });
  assert.equal(pctLine.discountAmount, 6);
  assert.equal(pctLine.lineSubtotal, 53.97);
  assert.equal(pctLine.taxAmount, 9.71);
  assert.equal(pctLine.lineTotal, 63.68);

  const decQty = calculateProposalLineItem({
    name: 'Decimal Qty',
    quantity: 1.5,
    unitPrice: 100.5,
    discountType: 'percentage',
    discountValue: 5,
    taxApplicable: true,
    taxRate: 18,
  });
  assert.equal(decQty.discountAmount, 7.54);
  assert.equal(decQty.lineSubtotal, 143.21);
  assert.equal(decQty.taxAmount, 25.78);
  assert.equal(decQty.lineTotal, 168.99);

  // Max safe DECIMAL(12,2) value works cleanly
  const safeMaxLine = calculateProposalLineItem({
    name: 'Safe Enterprise Contract',
    quantity: 1,
    unitPrice: MAX_DECIMAL_12_2,
    discountType: 'percentage',
    discountValue: 0,
    taxApplicable: false,
  });
  assert.equal(safeMaxLine.lineTotal, MAX_DECIMAL_12_2);

  // Single-line overflow beyond DECIMAL(12,2) rejected with 400
  assert.throws(
    () =>
      calculateProposalLineItem({
        name: 'Overflow Single Line',
        quantity: 1000,
        unitPrice: 9999999,
        taxApplicable: true,
        taxRate: 18,
      }),
    ProposalFinancialValidationError
  );

  // Huge inputs rejected before float/BigInt overflow
  assert.throws(
    () =>
      calculateProposalLineItem({
        name: 'Massive Overflow',
        quantity: 100000,
        unitPrice: 1000000000,
      }),
    ProposalFinancialValidationError
  );

  // Multi-line aggregate overflow rejected with 400
  assert.throws(
    () =>
      calculateProposalFinancials([
        { name: 'Part 1', quantity: 1, unitPrice: 6_000_000_000, taxApplicable: false },
        { name: 'Part 2', quantity: 1, unitPrice: 6_000_000_000, taxApplicable: false },
      ]),
    ProposalFinancialValidationError
  );

  // Negative & over-discount guards
  assert.throws(
    () => calculateProposalLineItem({ name: 'Zero Qty', quantity: 0, unitPrice: 100 }),
    ProposalFinancialValidationError
  );
  assert.throws(
    () => calculateProposalLineItem({ name: 'Neg Price', quantity: 1, unitPrice: -1 }),
    ProposalFinancialValidationError
  );
  assert.throws(
    () =>
      calculateProposalLineItem({
        name: 'Fixed > Gross',
        quantity: 1,
        unitPrice: 1000,
        discountType: 'fixed',
        discountValue: 1200,
      }),
    ProposalFinancialValidationError
  );
});

// -------------------------------------------------------------
// 2. Seeded CRM RBAC Matrix (All 8 Seeded Roles)
// -------------------------------------------------------------

test('RBAC - Enforces seeded role matrix without Operation/Finance bypass', () => {
  const SEEDED_ROLES: Array<{ name: string; perms: string[] }> = [
    {
      name: 'Admin',
      perms: ['platform:admin', 'leads:read', 'leads:write', 'leads:delete', 'accounting:read', 'accounting:write', 'accounting:delete', 'settings:read', 'settings:write'],
    },
    {
      name: 'Super Admin',
      perms: ['platform:admin', 'leads:read', 'leads:write', 'leads:delete', 'accounting:read', 'accounting:write', 'accounting:delete', 'settings:read', 'settings:write'],
    },
    {
      name: 'Manager',
      perms: ['platform:admin', 'leads:read', 'leads:write', 'leads:delete', 'accounting:read', 'accounting:write', 'accounting:delete', 'settings:read', 'settings:write'],
    },
    {
      name: 'Team Leader',
      perms: ['leads:read', 'leads:write', 'accounting:read', 'accounting:write', 'settings:read'],
    },
    {
      name: 'Sale Executive',
      perms: ['leads:read', 'leads:write', 'accounting:read', 'accounting:write'],
    },
    {
      name: 'Employee',
      perms: ['leads:read', 'leads:write', 'accounting:read', 'accounting:write'],
    },
    {
      name: 'Finance',
      perms: ['leads:read', 'leads:write', 'accounting:read', 'accounting:write'],
    },
    {
      name: 'Operation',
      perms: ['leads:read', 'leads:write', 'accounting:read'],
    },
  ];

  for (const r of SEEDED_ROLES) {
    const canRead = evaluateProposalPermissions({
      roleName: r.name,
      permissionNames: r.perms,
      requiredPermissions: ['accounting:read', 'leads:read'],
      mode: 'any',
    });
    const canWrite = evaluateProposalPermissions({
      roleName: r.name,
      permissionNames: r.perms,
      requiredPermissions: ['accounting:write'],
      mode: 'all',
    });
    const canDelete = evaluateProposalPermissions({
      roleName: r.name,
      permissionNames: r.perms,
      requiredPermissions: ['accounting:delete', 'leads:delete'],
      mode: 'any',
    });
    const canWriteSettings = evaluateProposalPermissions({
      roleName: r.name,
      permissionNames: r.perms,
      requiredPermissions: ['settings:write'],
      mode: 'all',
    });

    assert.equal(canRead, true, `${r.name} should read`);
    if (r.name === 'Operation') {
      assert.equal(canWrite, false, 'Operation must NOT pass accounting:write');
      assert.equal(canDelete, false, 'Operation must NOT pass delete');
      assert.equal(canWriteSettings, false, 'Operation must NOT update settings');
    } else if (['Admin', 'Super Admin', 'Manager'].includes(r.name)) {
      assert.equal(canWrite, true);
      assert.equal(canDelete, true);
      assert.equal(canWriteSettings, true);
    } else {
      assert.equal(canWrite, true, `${r.name} has accounting:write`);
      assert.equal(canDelete, false, `${r.name} must NOT delete proposals`);
      assert.equal(canWriteSettings, false, `${r.name} must NOT update settings`);
    }
  }
});

// -------------------------------------------------------------
// 3. Validators: Dates, Numbering Format & CORS Security
// -------------------------------------------------------------

test('Validators & CORS - Rejects bad dates, missing {SEQ}, and unauthorized production origins', () => {
  const badDate = createProposalSchema.safeParse({
    title: 'Bad Date',
    clientName: 'ACME',
    proposalDate: '2026-12-20',
    validUntil: 'not-a-date',
    items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
  });
  assert.equal(badDate.success, false);

  const reversedDates = createProposalSchema.safeParse({
    title: 'Reversed Date',
    clientName: 'ACME',
    proposalDate: '2026-12-20',
    validUntil: '2026-12-10',
    items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
  });
  assert.equal(reversedDates.success, false);

  const badQueryDate = listProposalsQuerySchema.safeParse({ dateFrom: 'invalid-date' });
  assert.equal(badQueryDate.success, false);

  const missingSeq = updateProposalSettingsSchema.safeParse({
    companyName: 'ACME',
    numberingPrefix: 'ACME',
    numberingFormat: '{PREFIX}-{YYYY}',
  });
  assert.equal(missingSeq.success, false);

  // Production CORS allowlist
  assert.equal(
    isCorsOriginAllowed(undefined, { nodeEnv: 'production' }),
    true
  );
  assert.equal(
    isCorsOriginAllowed('https://arthovistaservices.sbs', { nodeEnv: 'production' }),
    true
  );
  assert.equal(
    isCorsOriginAllowed('https://crm.arthovistaservices.sbs', { nodeEnv: 'production' }),
    true
  );
  assert.equal(
    isCorsOriginAllowed('https://custom.partner.in', {
      nodeEnv: 'production',
      frontendUrl: 'https://custom.partner.in',
    }),
    true
  );
  assert.equal(
    isCorsOriginAllowed('https://evil.com', { nodeEnv: 'production' }),
    false
  );
  assert.equal(
    isCorsOriginAllowed('https://arthovistaservices.sbs.evil.com', { nodeEnv: 'production' }),
    false
  );
});

// -------------------------------------------------------------
// 4. Concurrent Numbering, Ownership, Approval Races & Workflow
// -------------------------------------------------------------

test('Proposal Maker Remediation - Ownership, Concurrency, Rejected Workflow, Versioning & Inactive User Guards', async () => {
  const db = createInMemoryProposalDb();

  const salesA: ProposalActorContext = { userId: 'user-sales-a', organizationId: 'org-a', userRole: 'Sale Executive' };
  const salesA2: ProposalActorContext = { userId: 'user-sales-a2', organizationId: 'org-a', userRole: 'Sale Executive' };
  const empA: ProposalActorContext = { userId: 'user-emp-a', organizationId: 'org-a', userRole: 'Employee' };
  const tlA: ProposalActorContext = { userId: 'user-tl-a', organizationId: 'org-a', userRole: 'Team Leader' };
  const finA: ProposalActorContext = { userId: 'user-fin-a', organizationId: 'org-a', userRole: 'Finance' };
  const opA: ProposalActorContext = { userId: 'user-op-a', organizationId: 'org-a', userRole: 'Operation' };
  const mgrA: ProposalActorContext = { userId: 'user-mgr-a', organizationId: 'org-a', userRole: 'Manager' };
  const adminA: ProposalActorContext = { userId: 'user-mgr-a2', organizationId: 'org-a', userRole: 'Admin' };
  const salesB: ProposalActorContext = { userId: 'user-sales-b', organizationId: 'org-b', userRole: 'Sale Executive' };

  const srv = await createProposalServiceCatalogItem(
    mgrA,
    {
      name: 'MSME Registration',
      category: 'MSME Registration',
      defaultPrice: 2500,
      taxApplicable: true,
      defaultTaxRate: 18,
      isActive: true,
    },
    db
  );

  // Operation cannot create proposals
  await assert.rejects(
    () =>
      createProposalService(
        opA,
        {
          title: 'Op Blocked',
          clientName: 'Client',
          validUntil: '2026-12-31',
          items: [{ name: 'MSME', quantity: 1, unitPrice: 1000 }],
        },
        db
      ),
    /Operation role does not have permission/
  );

  // Inactive assigned salesperson rejected
  await assert.rejects(
    () =>
      createProposalService(
        mgrA,
        {
          title: 'Inactive Assignee',
          clientName: 'Client',
          assignedSalespersonId: 'user-inactive-a',
          validUntil: '2026-12-31',
          items: [{ name: 'MSME', quantity: 1, unitPrice: 1000 }],
        },
        db
      ),
    /account is inactive/
  );

  // Sale Executive A creates proposal
  const propA = await createProposalService(
    salesA,
    {
      title: 'NexaTech MSME',
      clientName: 'NexaTech Pvt. Ltd.',
      leadId: 'lead-a',
      proposalDate: '2026-12-01',
      validUntil: '2026-12-31',
      items: [
        {
          serviceId: srv.id,
          name: srv.name,
          quantity: 1,
          unitPrice: 2500,
          discountType: 'percentage',
          discountValue: 10,
          taxApplicable: true,
          taxRate: 18,
        },
      ],
    },
    db
  );
  assert.equal(propA.proposalNumber, 'AV-PROP-2026-0001');

  // Same-org ownership isolation: Sale Executive A2 & Employee cannot read/mutate/duplicate A's proposal
  await assert.rejects(() => getProposalByIdService(salesA2, propA.id, db), /do not have permission/);
  await assert.rejects(() => getProposalByIdService(empA, propA.id, db), /do not have permission/);
  await assert.rejects(
    () => updateProposalService(salesA2, propA.id, { title: 'Hijack' }, db),
    /do not have permission/
  );
  await assert.rejects(() => duplicateProposalService(salesA2, propA.id, db), /do not have permission/);
  const listForSalesA2 = await listProposalsService(
    salesA2,
    { sortBy: 'createdAt', sortOrder: 'desc', page: 1, limit: 20 },
    db
  );
  assert.equal(listForSalesA2.proposals.length, 0);

  // Finance can read org proposal, but CANNOT mutate another rep's proposal
  const finRead = await getProposalByIdService(finA, propA.id, db);
  assert.equal(finRead.id, propA.id);
  await assert.rejects(
    () => updateProposalService(finA, propA.id, { title: 'Fin Mutate' }, db),
    /do not have permission/
  );

  // Operation cannot read draft owned by Sales A
  await assert.rejects(() => getProposalByIdService(opA, propA.id, db), /do not have permission/);

  // Team Leader CAN assist/edit Sales A's proposal, CANNOT edit Manager's proposal
  await updateProposalService(tlA, propA.id, { title: 'NexaTech MSME Updated' }, db);
  const mgrProp = await createProposalService(
    mgrA,
    {
      title: 'Manager Executive Deal',
      clientName: 'VIP Corp',
      validUntil: '2026-12-31',
      items: [{ name: 'Advisory', quantity: 1, unitPrice: 5000 }],
    },
    db
  );
  await assert.rejects(
    () => updateProposalService(tlA, mgrProp.id, { title: 'TL Hijack' }, db),
    /do not have permission/
  );

  // Only Admin/Super Admin/Manager can delete drafts; non-privileged blocked
  const dupForDelete = await duplicateProposalService(salesA, propA.id, db);
  await assert.rejects(
    () => deleteProposalService(salesA, dupForDelete.id, db),
    /do not have permission to delete/
  );
  await assert.rejects(
    () => deleteProposalService(tlA, dupForDelete.id, db),
    /do not have permission to delete/
  );
  await deleteProposalService(mgrA, dupForDelete.id, db);

  // Cross-org rejected
  await assert.rejects(() => getProposalByIdService(salesB, propA.id, db), /Proposal not found/);

  // Inactive / non-reviewer / self reviewer rejected at submission
  await assert.rejects(
    () =>
      submitProposalForApprovalService(
        salesA,
        propA.id,
        { reviewerId: 'user-inactive-a' },
        db
      ),
    /account is inactive/
  );
  await assert.rejects(
    () =>
      submitProposalForApprovalService(
        salesA,
        propA.id,
        { reviewerId: 'user-sales-a2' },
        db
      ),
    /authorized approval role/
  );

  // Concurrent approval submission: only 1 succeeds cleanly
  const submitResults = await Promise.allSettled([
    submitProposalForApprovalService(salesA, propA.id, { reviewerId: 'user-mgr-a' }, db),
    submitProposalForApprovalService(salesA, propA.id, { reviewerId: 'user-mgr-a' }, db),
  ]);
  const submitFulfilled = submitResults.filter((r) => r.status === 'fulfilled');
  const submitRejected = submitResults.filter((r) => r.status === 'rejected');
  assert.equal(submitFulfilled.length, 1);
  assert.equal(submitRejected.length, 1);
  const firstApproval = (submitFulfilled[0] as PromiseFulfilledResult<any>).value.approval;

  // Concurrent approval race: Manager rejects & Admin tries to approve simultaneously — ONLY ONE succeeds
  const raceDecisions = await Promise.allSettled([
    decideProposalApprovalService(
      mgrA,
      firstApproval.id,
      'rejected',
      { rejectionReason: 'Margin below threshold' },
      db
    ),
    decideProposalApprovalService(
      adminA,
      firstApproval.id,
      'approved',
      { reviewerNotes: 'Approve simultaneously' },
      db
    ),
  ]);
  assert.equal(raceDecisions.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(raceDecisions.filter((r) => r.status === 'rejected').length, 1);

  // Approve propA cleanly if concurrent race happened to pick reject first
  const afterDecision = await getProposalByIdService(salesA, propA.id, db);
  if (afterDecision.status === 'rejected') {
    await transitionProposalStatusService(salesA, propA.id, 'draft', undefined, db);
    const { approval: reApproval } = await submitProposalForApprovalService(
      salesA,
      propA.id,
      { reviewerId: 'user-fin-a', notes: 'Resubmit' },
      db
    );
    await decideProposalApprovalService(finA, reApproval.id, 'approved', {}, db);
  }

  // Deterministic Rejected Proposal Workflow: reject -> block silent edit -> reopen -> resubmit -> approve
  const rejProp = await createProposalService(
    salesA,
    {
      title: 'Rejected Revision Flow',
      clientName: 'Revision Co',
      validUntil: '2026-12-31',
      items: [{ name: 'Advisory', quantity: 1, unitPrice: 4000 }],
    },
    db
  );
  const { approval: rejApr1 } = await submitProposalForApprovalService(salesA, rejProp.id, {}, db);
  await decideProposalApprovalService(
    mgrA,
    rejApr1.id,
    'rejected',
    { rejectionReason: 'Pricing incomplete' },
    db
  );
  await assert.rejects(
    () => updateProposalService(salesA, rejProp.id, { title: 'Silent Edit' }, db),
    /explicitly reopened to draft/
  );
  const reopened = await transitionProposalStatusService(salesA, rejProp.id, 'draft', undefined, db);
  assert.equal(reopened.status, 'draft');
  await updateProposalService(salesA, rejProp.id, { title: 'Revised Scope After Rejection' }, db);
  const { approval: rejApr2 } = await submitProposalForApprovalService(salesA, rejProp.id, {}, db);
  await decideProposalApprovalService(finA, rejApr2.id, 'approved', {}, db);
  const rejHistory = await listProposalApprovalsService(mgrA, 'all', db);
  const rejRecords = rejHistory.filter((a: any) => a.proposalId === rejProp.id);
  assert.equal(rejRecords.length, 2);
  assert.equal(rejRecords.some((a: any) => a.status === 'rejected'), true);
  assert.equal(rejRecords.some((a: any) => a.status === 'approved'), true);

  // Concurrent proposal creations allocate distinct unique numbers
  const concurrentCreated = await Promise.all([
    createProposalService(
      salesA,
      { title: 'Conc 1', clientName: 'C1', validUntil: '2026-12-31', items: [{ name: 'S', quantity: 1, unitPrice: 500 }] },
      db
    ),
    createProposalService(
      salesA,
      { title: 'Conc 2', clientName: 'C2', validUntil: '2026-12-31', items: [{ name: 'S', quantity: 1, unitPrice: 500 }] },
      db
    ),
    createProposalService(
      salesA,
      { title: 'Conc 3', clientName: 'C3', validUntil: '2026-12-31', items: [{ name: 'S', quantity: 1, unitPrice: 500 }] },
      db
    ),
  ]);
  assert.equal(new Set(concurrentCreated.map((c) => c.proposalNumber)).size, 3);

  // Send proposal (creates v1 snapshot), then verify Operation can read post-approval proposal
  const sent = await transitionProposalStatusService(salesA, propA.id, 'sent', undefined, db);
  assert.equal(sent.status, 'sent');
  const opReadSent = await getProposalByIdService(opA, propA.id, db);
  assert.equal(opReadSent.id, propA.id);

  // Revision requires >= 3 char changeReason and stores it in ProposalVersion atomically
  await assert.rejects(
    () =>
      updateProposalService(
        salesA,
        propA.id,
        { createNewVersion: true, changeReason: '' },
        db
      ),
    /change reason/i
  );

  await updateProposalServiceCatalogItem(mgrA, srv.id, { defaultPrice: 5000 }, db);
  const revised = await updateProposalService(
    salesA,
    propA.id,
    {
      title: 'NexaTech MSME Rev 2',
      createNewVersion: true,
      changeReason: 'Client requested 2 units at updated rate',
      items: [
        {
          serviceId: srv.id,
          name: srv.name,
          quantity: 2,
          unitPrice: 5000,
          discountType: 'percentage',
          discountValue: 0,
          taxApplicable: true,
          taxRate: 18,
        },
      ],
    },
    db
  );
  assert.equal(revised.currentVersion, 2);
  assert.equal(revised.status, 'draft');
  assert.equal(revised.grandTotal, 11800);

  const versions = await listProposalVersionsService(salesA, propA.id, db);
  assert.equal(versions.length, 2);
  assert.equal(versions[0].versionNumber, 2);
  assert.equal(versions[0].changeReason, 'Client requested 2 units at updated rate');
  assert.equal((versions[0].snapshotData as any).changeReason, 'Client requested 2 units at updated rate');
  assert.equal(versions[1].versionNumber, 1);
  assert.equal((versions[1].snapshotData as any).grandTotal, 2655);
  assert.equal((versions[1].snapshotData as any).lineItems[0].unitPrice, 2500);

  // Cancellation while pending_approval marks open pending approvals as 'cancelled'
  const cancelProp = await createProposalService(
    salesA,
    {
      title: 'To Be Cancelled',
      clientName: 'Cancel Co',
      validUntil: '2026-12-31',
      items: [{ name: 'Advisory', quantity: 1, unitPrice: 1000 }],
    },
    db
  );
  await submitProposalForApprovalService(salesA, cancelProp.id, {}, db);
  await transitionProposalStatusService(salesA, cancelProp.id, 'cancelled', 'Client paused project', db);
  const cancelledApprovals = await listProposalApprovalsService(mgrA, 'cancelled', db);
  assert.equal(cancelledApprovals.some((a: any) => a.proposalId === cancelProp.id), true);
  const stillPending = await listProposalApprovalsService(mgrA, 'pending', db);
  assert.equal(stillPending.some((a: any) => a.proposalId === cancelProp.id), false);

  // Settings isolation still holds
  const settingsB = await getProposalSettingsService(salesB, db);
  assert.equal(settingsB.numberingPrefix, 'AV-PROP');

  // Verify buildProposalSnapshotData utility
  const snap = buildProposalSnapshotData({ ...sent, changeReason: 'Direct check' } as any);
  assert.equal(snap.changeReason, 'Direct check');
});
