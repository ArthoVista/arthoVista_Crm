import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import {
  calculateProposalFinancials,
  type ProposalLineCalculationInput,
} from './proposalFinancial.service';
import { allocateProposalNumberTx } from './proposalNumbering.service';
import {
  assertApprovalDecisionAllowed,
  assertProposalRecordAccess,
  assertValidProposalTransition,
  buildProposalSnapshotData,
  canAssignProposalsToOthers,
  canDeleteProposalsByRole,
  isAuthorizedApprovalReviewer,
  isPrivilegedProposalRole,
  isProposalDirectlyEditable,
  ProposalWorkflowError,
  requiresNewVersionOnEdit,
  type ProposalLifecycleStatus,
} from './proposalWorkflow.service';

export interface ProposalActorContext {
  userId: string;
  organizationId: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
}

function assertTenantContext(ctx: ProposalActorContext) {
  if (!ctx.organizationId || !ctx.userId) {
    throw new ProposalWorkflowError(
      'Authenticated organization context is required.',
      403,
      'ORGANIZATION_ACCESS_DENIED'
    );
  }
}

function serializeDecimal(val: unknown): number {
  return Number(val ?? 0);
}

export function serializeLineItem(item: any) {
  return {
    id: item.id,
    proposalId: item.proposalId,
    serviceId: item.serviceId ?? null,
    name: item.name,
    category: item.category ?? null,
    description: item.description ?? null,
    quantity: serializeDecimal(item.quantity),
    unitPrice: serializeDecimal(item.unitPrice),
    discountType: item.discountType as 'percentage' | 'fixed',
    discountValue: serializeDecimal(item.discountValue),
    discountAmount: serializeDecimal(item.discountAmount),
    taxApplicable: Boolean(item.taxApplicable),
    taxRate: serializeDecimal(item.taxRate),
    taxAmount: serializeDecimal(item.taxAmount),
    lineSubtotal: serializeDecimal(item.lineSubtotal),
    lineTotal: serializeDecimal(item.lineTotal),
    sortOrder: Number(item.sortOrder ?? 0),
  };
}

export function serializeProposal(p: any) {
  return {
    id: p.id,
    organizationId: p.organizationId,
    proposalNumber: p.proposalNumber,
    title: p.title,
    clientName: p.clientName,
    contactPerson: p.contactPerson ?? null,
    clientEmail: p.clientEmail ?? null,
    clientPhone: p.clientPhone ?? null,
    clientAddress: p.clientAddress ?? null,
    leadId: p.leadId ?? null,
    lead: p.lead
      ? {
          id: p.lead.id,
          leadId: p.lead.leadId,
          name: p.lead.name,
          company: p.lead.company ?? null,
        }
      : null,
    assignedSalespersonId: p.assignedSalespersonId ?? null,
    assignedSalesperson: p.assignedSalesperson
      ? {
          id: p.assignedSalesperson.id,
          firstName: p.assignedSalesperson.firstName,
          lastName: p.assignedSalesperson.lastName,
          email: p.assignedSalesperson.email,
        }
      : null,
    createdById: p.createdById,
    createdBy: p.createdBy
      ? {
          id: p.createdBy.id,
          firstName: p.createdBy.firstName,
          lastName: p.createdBy.lastName,
          email: p.createdBy.email,
        }
      : null,
    templateId: p.templateId ?? null,
    proposalDate: p.proposalDate instanceof Date ? p.proposalDate.toISOString() : p.proposalDate,
    validUntil: p.validUntil instanceof Date ? p.validUntil.toISOString() : p.validUntil,
    status: p.status,
    subtotal: serializeDecimal(p.subtotal),
    totalDiscount: serializeDecimal(p.totalDiscount),
    totalTax: serializeDecimal(p.totalTax),
    grandTotal: serializeDecimal(p.grandTotal),
    currency: p.currency || 'INR',
    executiveSummary: p.executiveSummary ?? null,
    clientRequirements: p.clientRequirements ?? null,
    scopeOfWork: p.scopeOfWork ?? null,
    deliverables: p.deliverables ?? null,
    timeline: p.timeline ?? null,
    paymentTerms: p.paymentTerms ?? null,
    termsAndConditions: p.termsAndConditions ?? null,
    internalNotes: p.internalNotes ?? null,
    currentVersion: Number(p.currentVersion ?? 1),
    sentAt: p.sentAt ? new Date(p.sentAt).toISOString() : null,
    viewedAt: p.viewedAt ? new Date(p.viewedAt).toISOString() : null,
    acceptedAt: p.acceptedAt ? new Date(p.acceptedAt).toISOString() : null,
    rejectedAt: p.rejectedAt ? new Date(p.rejectedAt).toISOString() : null,
    rejectionReason: p.rejectionReason ?? null,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
    updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : p.updatedAt,
    lineItems: Array.isArray(p.lineItems) ? p.lineItems.map(serializeLineItem) : [],
    approvals: Array.isArray(p.approvals)
      ? p.approvals.map((a: any) => ({
          id: a.id,
          proposalId: a.proposalId,
          requestedById: a.requestedById,
          reviewerId: a.reviewerId ?? null,
          status: a.status,
          requestedAt: a.requestedAt instanceof Date ? a.requestedAt.toISOString() : a.requestedAt,
          reviewedAt: a.reviewedAt ? new Date(a.reviewedAt).toISOString() : null,
          reviewerNotes: a.reviewerNotes ?? null,
          rejectionReason: a.rejectionReason ?? null,
        }))
      : undefined,
  };
}

function buildProposalVisibilityScopeWhere(
  ctx: ProposalActorContext
): Prisma.ProposalWhereInput {
  const role = (ctx.userRole || '').trim();
  if (
    isPrivilegedProposalRole(role) ||
    role === 'Team Leader' ||
    role === 'Finance'
  ) {
    return {};
  }
  if (role === 'Operation' || role === 'Operations') {
    return {
      OR: [
        { createdById: ctx.userId },
        { assignedSalespersonId: ctx.userId },
        { status: { in: ['approved', 'sent', 'viewed', 'accepted', 'expired'] } },
      ],
    };
  }
  // Sale Executive, Sales Executive, Employee, or standard users: own records only
  return {
    OR: [{ createdById: ctx.userId }, { assignedSalespersonId: ctx.userId }],
  };
}

async function resolveCreatorRoleNameTx(
  tx: Prisma.TransactionClient | typeof prisma,
  userId: string,
  organizationId: string,
  actorRole?: string | null
): Promise<string | null> {
  if (actorRole !== 'Team Leader') return null;
  const membership = await tx.userOrganizationRole.findFirst({
    where: { userId, organizationId },
    include: { role: { select: { name: true } } },
  });
  return membership?.role?.name ?? null;
}

function assertValidProposalDates(proposalDate: Date, validUntil: Date) {
  if (Number.isNaN(proposalDate.getTime())) {
    throw new ProposalWorkflowError(
      'Proposal date must be a valid ISO date.',
      400,
      'INVALID_PROPOSAL_DATE'
    );
  }
  if (Number.isNaN(validUntil.getTime())) {
    throw new ProposalWorkflowError(
      'Valid until date must be a valid ISO date.',
      400,
      'INVALID_VALID_UNTIL_DATE'
    );
  }
  const pDay = proposalDate.toISOString().slice(0, 10);
  const vDay = validUntil.toISOString().slice(0, 10);
  if (vDay < pDay) {
    throw new ProposalWorkflowError(
      'Valid until date must be on or after the proposal date.',
      400,
      'INVALID_DATE_RANGE'
    );
  }
}

async function recordProposalAuditTx(
  tx: Prisma.TransactionClient,
  ctx: ProposalActorContext,
  action: string,
  entity: string,
  entityId: string,
  oldValue: unknown,
  newValue: unknown
) {
  await tx.auditLog.create({
    data: {
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      action,
      entity,
      entityId,
      oldValue: oldValue !== undefined ? (oldValue as Prisma.InputJsonValue) : undefined,
      newValue: newValue !== undefined ? (newValue as Prisma.InputJsonValue) : undefined,
      ipAddress: ctx.ipAddress ?? null,
      userAgent: ctx.userAgent ?? null,
    },
  });
}

async function validateOrganizationReferencesTx(
  tx: Prisma.TransactionClient,
  organizationId: string,
  params: {
    leadId?: string | null;
    assignedSalespersonId?: string | null;
    templateId?: string | null;
    serviceIds?: Array<string | null | undefined>;
    reviewerId?: string | null;
    requireReviewerRole?: boolean;
  }
) {
  if (params.leadId) {
    const lead = await tx.lead.findFirst({
      where: {
        id: params.leadId,
        organizationId,
        isDeleted: false,
      },
      select: { id: true },
    });
    if (!lead) {
      throw new ProposalWorkflowError(
        'Selected lead does not exist in this organization.',
        404,
        'LEAD_NOT_FOUND'
      );
    }
  }

  if (params.assignedSalespersonId) {
    const membership = await tx.userOrganizationRole.findFirst({
      where: {
        userId: params.assignedSalespersonId,
        organizationId,
      },
      include: {
        user: { select: { id: true, status: true } },
      },
    });
    if (!membership) {
      throw new ProposalWorkflowError(
        'Assigned salesperson does not belong to this organization.',
        403,
        'SALESPERSON_OUTSIDE_ORG'
      );
    }
    if (membership.user && membership.user.status !== 'active') {
      throw new ProposalWorkflowError(
        'Assigned salesperson account is inactive.',
        400,
        'SALESPERSON_INACTIVE'
      );
    }
  }

  if (params.reviewerId) {
    const membership = await tx.userOrganizationRole.findFirst({
      where: {
        userId: params.reviewerId,
        organizationId,
      },
      include: {
        user: { select: { id: true, status: true } },
        role: { select: { name: true } },
      },
    });
    if (!membership) {
      throw new ProposalWorkflowError(
        'Selected reviewer does not belong to this organization.',
        403,
        'REVIEWER_OUTSIDE_ORG'
      );
    }
    if (membership.user && membership.user.status !== 'active') {
      throw new ProposalWorkflowError(
        'Selected reviewer account is inactive.',
        400,
        'REVIEWER_INACTIVE'
      );
    }
    if (
      params.requireReviewerRole &&
      !isAuthorizedApprovalReviewer(membership.role?.name)
    ) {
      throw new ProposalWorkflowError(
        'Selected reviewer does not hold an authorized approval role.',
        400,
        'INVALID_REVIEWER_ROLE'
      );
    }
  }

  if (params.templateId) {
    const template = await tx.proposalTemplate.findFirst({
      where: { id: params.templateId, organizationId },
      select: { id: true },
    });
    if (!template) {
      throw new ProposalWorkflowError(
        'Selected template was not found in this organization.',
        404,
        'TEMPLATE_NOT_FOUND'
      );
    }
  }

  const cleanServiceIds = Array.from(
    new Set((params.serviceIds || []).filter((id): id is string => Boolean(id)))
  );
  if (cleanServiceIds.length > 0) {
    const count = await tx.proposalServiceCatalog.count({
      where: {
        id: { in: cleanServiceIds },
        organizationId,
      },
    });
    if (count !== cleanServiceIds.length) {
      throw new ProposalWorkflowError(
        'One or more referenced services do not belong to this organization.',
        404,
        'SERVICE_NOT_FOUND'
      );
    }
  }
}

const PROPOSAL_INCLUDE = {
  lead: { select: { id: true, leadId: true, name: true, company: true } },
  assignedSalesperson: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  createdBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  lineItems: { orderBy: { sortOrder: 'asc' as const } },
  approvals: { orderBy: { requestedAt: 'desc' as const } },
};

export async function listProposalsService(
  ctx: ProposalActorContext,
  query: {
    search?: string;
    status?: string;
    salespersonId?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
    page: number;
    limit: number;
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  const scopeWhere = buildProposalVisibilityScopeWhere(ctx);
  const filters: Prisma.ProposalWhereInput[] = [
    { organizationId: ctx.organizationId, deletedAt: null },
  ];
  if (Object.keys(scopeWhere).length > 0) {
    filters.push(scopeWhere);
  }
  if (query.status && query.status !== 'all') {
    filters.push({ status: query.status });
  }
  if (query.salespersonId) {
    filters.push({ assignedSalespersonId: query.salespersonId });
  }
  if (query.dateFrom || query.dateTo) {
    filters.push({
      proposalDate: {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(`${query.dateTo}T23:59:59.999Z`) } : {}),
      },
    });
  }
  if (query.search) {
    filters.push({
      OR: [
        { proposalNumber: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { clientName: { contains: query.search, mode: 'insensitive' } },
        { contactPerson: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.ProposalWhereInput =
    filters.length === 1 ? filters[0] : { AND: filters };

  const orderBy: Prisma.ProposalOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };

  const [rows, total] = await Promise.all([
    db.proposal.findMany({
      where,
      include: PROPOSAL_INCLUDE,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    db.proposal.count({ where }),
  ]);

  return {
    proposals: rows.map(serializeProposal),
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getProposalOverviewService(
  ctx: ProposalActorContext,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  const scopeWhere = buildProposalVisibilityScopeWhere(ctx);
  const proposals = await db.proposal.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      ...scopeWhere,
    },
    select: {
      id: true,
      proposalNumber: true,
      title: true,
      clientName: true,
      status: true,
      grandTotal: true,
      proposalDate: true,
      createdAt: true,
      sentAt: true,
      viewedAt: true,
      acceptedAt: true,
      assignedSalesperson: {
        select: { firstName: true, lastName: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const counts = {
    total: proposals.length,
    draft: 0,
    pending_approval: 0,
    approved: 0,
    sent: 0,
    viewed: 0,
    accepted: 0,
    rejected: 0,
    expired: 0,
    cancelled: 0,
  };

  const valueByStatus: Record<string, number> = {};
  const monthMap = new Map<
    string,
    { sortKey: string; month: string; created: number; accepted: number; rejected: number; value: number }
  >();

  let acceptedValue = 0;
  let totalPipelineValue = 0;

  for (const p of proposals) {
    const statusKey = p.status as keyof typeof counts;
    if (statusKey in counts && statusKey !== 'total') {
      counts[statusKey] += 1;
    }
    const amt = Number(p.grandTotal || 0);
    totalPipelineValue += amt;
    valueByStatus[p.status] = (valueByStatus[p.status] || 0) + amt;
    if (p.status === 'accepted') acceptedValue += amt;

    const dt = new Date(p.proposalDate || p.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const bucket = monthMap.get(sortKey) ?? {
        sortKey,
        month: label,
        created: 0,
        accepted: 0,
        rejected: 0,
        value: 0,
      };
      bucket.created += 1;
      bucket.value = Math.round((bucket.value + amt) * 100) / 100;
      if (p.status === 'accepted') bucket.accepted += 1;
      if (p.status === 'rejected') bucket.rejected += 1;
      monthMap.set(sortKey, bucket);
    }
  }

  const decided = counts.accepted + counts.rejected;
  const conversionRate =
    decided > 0 ? Math.round(((counts.accepted / decided) * 100) * 100) / 100 : 0;

  const isWideAuditScope =
    isPrivilegedProposalRole(ctx.userRole) ||
    ctx.userRole === 'Team Leader' ||
    ctx.userRole === 'Finance';

  const recentAuditLogs = await db.auditLog.findMany({
    where: {
      organizationId: ctx.organizationId,
      entity: { in: ['Proposal', 'ProposalApproval', 'ProposalVersion'] },
      ...(isWideAuditScope ? {} : { userId: ctx.userId }),
    },
    include: {
      user: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 12,
  });

  return {
    counts,
    conversionRate,
    acceptedValue: Math.round(acceptedValue * 100) / 100,
    totalPipelineValue: Math.round(totalPipelineValue * 100) / 100,
    valueByStatus,
    monthlyTrends: Array.from(monthMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ month, created, accepted, rejected, value }) => ({
        month,
        created,
        accepted,
        rejected,
        value,
      })),
    recentProposals: proposals.slice(0, 6).map((p) => ({
      id: p.id,
      proposalNumber: p.proposalNumber,
      title: p.title,
      clientName: p.clientName,
      status: p.status,
      grandTotal: Number(p.grandTotal),
      proposalDate: p.proposalDate.toISOString(),
      salespersonName: p.assignedSalesperson
        ? `${p.assignedSalesperson.firstName} ${p.assignedSalesperson.lastName}`.trim()
        : 'Unassigned',
    })),
    recentAuditLogs: recentAuditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      actorName: log.user
        ? `${log.user.firstName} ${log.user.lastName}`.trim()
        : 'System',
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function getProposalByIdService(
  ctx: ProposalActorContext,
  proposalId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const proposal = await db.proposal.findFirst({
    where: {
      id: proposalId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    include: PROPOSAL_INCLUDE,
  });

  if (!proposal) {
    throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
  }

  assertProposalRecordAccess({
    userId: ctx.userId,
    userRole: ctx.userRole,
    createdById: proposal.createdById,
    assignedSalespersonId: proposal.assignedSalespersonId,
    status: proposal.status,
    action: 'read',
  });

  return serializeProposal(proposal);
}

export async function createProposalService(
  ctx: ProposalActorContext,
  input: {
    title: string;
    clientName: string;
    contactPerson?: string | null;
    clientEmail?: string | null;
    clientPhone?: string | null;
    clientAddress?: string | null;
    leadId?: string | null;
    assignedSalespersonId?: string | null;
    templateId?: string | null;
    proposalDate?: string;
    validUntil: string;
    currency?: string;
    executiveSummary?: string | null;
    clientRequirements?: string | null;
    scopeOfWork?: string | null;
    deliverables?: string | null;
    timeline?: string | null;
    paymentTerms?: string | null;
    termsAndConditions?: string | null;
    internalNotes?: string | null;
    items: ProposalLineCalculationInput[];
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  if (ctx.userRole === 'Operation' || ctx.userRole === 'Operations') {
    throw new ProposalWorkflowError(
      'Operation role does not have permission to create proposals.',
      403,
      'PROPOSAL_MUTATION_FORBIDDEN'
    );
  }

  const targetSalespersonId = input.assignedSalespersonId ?? ctx.userId;
  if (
    targetSalespersonId !== ctx.userId &&
    !canAssignProposalsToOthers(ctx.userRole)
  ) {
    throw new ProposalWorkflowError(
      'You can only create proposals assigned to yourself.',
      403,
      'SALESPERSON_ASSIGNMENT_FORBIDDEN'
    );
  }

  const proposalDateObj = input.proposalDate
    ? new Date(input.proposalDate)
    : new Date();
  const validUntilObj = new Date(input.validUntil);
  assertValidProposalDates(proposalDateObj, validUntilObj);

  const financials = calculateProposalFinancials(input.items);

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    await validateOrganizationReferencesTx(tx, ctx.organizationId, {
      leadId: input.leadId,
      assignedSalespersonId: targetSalespersonId,
      templateId: input.templateId,
      serviceIds: financials.items.map((i) => i.serviceId),
    });

    const proposalYear = proposalDateObj.getFullYear();

    const proposalNumber = await allocateProposalNumberTx(
      tx,
      ctx.organizationId,
      proposalYear
    );

    const created = await tx.proposal.create({
      data: {
        organizationId: ctx.organizationId,
        proposalNumber,
        title: input.title,
        clientName: input.clientName,
        contactPerson: input.contactPerson ?? null,
        clientEmail: input.clientEmail || null,
        clientPhone: input.clientPhone ?? null,
        clientAddress: input.clientAddress ?? null,
        leadId: input.leadId ?? null,
        assignedSalespersonId: targetSalespersonId,
        createdById: ctx.userId,
        templateId: input.templateId ?? null,
        proposalDate: proposalDateObj,
        validUntil: validUntilObj,
        status: 'draft',
        subtotal: financials.subtotal,
        totalDiscount: financials.totalDiscount,
        totalTax: financials.totalTax,
        grandTotal: financials.grandTotal,
        currency: input.currency || 'INR',
        executiveSummary: input.executiveSummary ?? null,
        clientRequirements: input.clientRequirements ?? null,
        scopeOfWork: input.scopeOfWork ?? null,
        deliverables: input.deliverables ?? null,
        timeline: input.timeline ?? null,
        paymentTerms: input.paymentTerms ?? null,
        termsAndConditions: input.termsAndConditions ?? null,
        internalNotes: input.internalNotes ?? null,
        currentVersion: 1,
        lineItems: {
          create: financials.items.map((item) => ({
            serviceId: item.serviceId,
            name: item.name,
            category: item.category,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountType: item.discountType,
            discountValue: item.discountValue,
            discountAmount: item.discountAmount,
            taxApplicable: item.taxApplicable,
            taxRate: item.taxRate,
            taxAmount: item.taxAmount,
            lineSubtotal: item.lineSubtotal,
            lineTotal: item.lineTotal,
            sortOrder: item.sortOrder,
          })),
        },
      },
      include: PROPOSAL_INCLUDE,
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_CREATED',
      'Proposal',
      created.id,
      undefined,
      {
        proposalNumber: created.proposalNumber,
        title: created.title,
        grandTotal: Number(created.grandTotal),
      }
    );

    return serializeProposal(created);
  });
}

export async function updateProposalService(
  ctx: ProposalActorContext,
  proposalId: string,
  input: {
    title?: string;
    clientName?: string;
    contactPerson?: string | null;
    clientEmail?: string | null;
    clientPhone?: string | null;
    clientAddress?: string | null;
    leadId?: string | null;
    assignedSalespersonId?: string | null;
    templateId?: string | null;
    proposalDate?: string;
    validUntil?: string;
    currency?: string;
    executiveSummary?: string | null;
    clientRequirements?: string | null;
    scopeOfWork?: string | null;
    deliverables?: string | null;
    timeline?: string | null;
    paymentTerms?: string | null;
    termsAndConditions?: string | null;
    internalNotes?: string | null;
    items?: ProposalLineCalculationInput[];
    createNewVersion?: boolean;
    changeReason?: string;
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: PROPOSAL_INCLUDE,
    });

    if (!existing) {
      throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const creatorRoleName = await resolveCreatorRoleNameTx(
      tx,
      existing.createdById,
      ctx.organizationId,
      ctx.userRole
    );

    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: existing.createdById,
      assignedSalespersonId: existing.assignedSalespersonId,
      status: existing.status,
      creatorRoleName,
      action: 'mutate',
    });

    if (
      input.assignedSalespersonId !== undefined &&
      input.assignedSalespersonId !== existing.assignedSalespersonId &&
      input.assignedSalespersonId !== ctx.userId &&
      !canAssignProposalsToOthers(ctx.userRole)
    ) {
      throw new ProposalWorkflowError(
        'You do not have permission to reassign proposals to another user.',
        403,
        'SALESPERSON_ASSIGNMENT_FORBIDDEN'
      );
    }

    const nextProposalDate =
      input.proposalDate !== undefined
        ? new Date(input.proposalDate)
        : new Date(existing.proposalDate);
    const nextValidUntil =
      input.validUntil !== undefined
        ? new Date(input.validUntil)
        : new Date(existing.validUntil);
    assertValidProposalDates(nextProposalDate, nextValidUntil);

    const canEditDirectly = isProposalDirectlyEditable(existing.status);
    const needsNewVersion = requiresNewVersionOnEdit(
      existing.status,
      existing.sentAt
    );
    const canVersionEdit = needsNewVersion && Boolean(input.createNewVersion);

    if (!canEditDirectly && !canVersionEdit) {
      if (existing.status === 'rejected' && !existing.sentAt) {
        throw new ProposalWorkflowError(
          'Rejected proposals must be explicitly reopened to draft before editing and resubmitting.',
          409,
          'REJECTED_REOPEN_REQUIRED'
        );
      }
      if (needsNewVersion) {
        throw new ProposalWorkflowError(
          'Sent or client-rejected proposals cannot be silently edited. Pass createNewVersion=true with a changeReason to preserve a historical version snapshot.',
          409,
          'PROPOSAL_VERSION_REQUIRED'
        );
      }
      throw new ProposalWorkflowError(
        `Proposal in status "${existing.status}" cannot be edited directly.`,
        409,
        'PROPOSAL_LOCKED'
      );
    }

    const cleanChangeReason = (input.changeReason || '').trim();
    if (canVersionEdit && cleanChangeReason.length < 3) {
      throw new ProposalWorkflowError(
        'A change reason (minimum 3 characters) is required when revising a sent proposal.',
        400,
        'CHANGE_REASON_REQUIRED'
      );
    }

    let nextVersionNumber = existing.currentVersion;
    if (canVersionEdit) {
      const existingSnapshot = await tx.proposalVersion.findUnique({
        where: {
          proposalId_versionNumber: {
            proposalId: existing.id,
            versionNumber: existing.currentVersion,
          },
        },
      });
      if (!existingSnapshot) {
        const snapshot = buildProposalSnapshotData({
          ...existing,
          changeReason: 'Archived pre-revision snapshot',
        });
        await tx.proposalVersion.create({
          data: {
            proposalId: existing.id,
            versionNumber: existing.currentVersion,
            snapshotData: snapshot as Prisma.InputJsonValue,
            createdById: ctx.userId,
            changeReason: 'Archived pre-revision snapshot',
          },
        });
      }

      const latestVersionRow = await tx.proposalVersion.findFirst({
        where: { proposalId: existing.id },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      nextVersionNumber =
        Math.max(existing.currentVersion, latestVersionRow?.versionNumber ?? 0) + 1;
    }

    const financials = input.items
      ? calculateProposalFinancials(input.items)
      : null;

    await validateOrganizationReferencesTx(tx, ctx.organizationId, {
      leadId: input.leadId,
      assignedSalespersonId: input.assignedSalespersonId,
      templateId: input.templateId,
      serviceIds: financials?.items.map((i) => i.serviceId),
    });

    if (financials) {
      await tx.proposalLineItem.deleteMany({
        where: { proposalId: existing.id },
      });
    }

    const updated = await tx.proposal.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.clientName !== undefined ? { clientName: input.clientName } : {}),
        ...(input.contactPerson !== undefined
          ? { contactPerson: input.contactPerson }
          : {}),
        ...(input.clientEmail !== undefined
          ? { clientEmail: input.clientEmail || null }
          : {}),
        ...(input.clientPhone !== undefined ? { clientPhone: input.clientPhone } : {}),
        ...(input.clientAddress !== undefined
          ? { clientAddress: input.clientAddress }
          : {}),
        ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
        ...(input.assignedSalespersonId !== undefined
          ? { assignedSalespersonId: input.assignedSalespersonId }
          : {}),
        ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
        ...(input.proposalDate !== undefined ? { proposalDate: nextProposalDate } : {}),
        ...(input.validUntil !== undefined ? { validUntil: nextValidUntil } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.executiveSummary !== undefined
          ? { executiveSummary: input.executiveSummary }
          : {}),
        ...(input.clientRequirements !== undefined
          ? { clientRequirements: input.clientRequirements }
          : {}),
        ...(input.scopeOfWork !== undefined ? { scopeOfWork: input.scopeOfWork } : {}),
        ...(input.deliverables !== undefined
          ? { deliverables: input.deliverables }
          : {}),
        ...(input.timeline !== undefined ? { timeline: input.timeline } : {}),
        ...(input.paymentTerms !== undefined
          ? { paymentTerms: input.paymentTerms }
          : {}),
        ...(input.termsAndConditions !== undefined
          ? { termsAndConditions: input.termsAndConditions }
          : {}),
        ...(input.internalNotes !== undefined
          ? { internalNotes: input.internalNotes }
          : {}),
        ...(financials
          ? {
              subtotal: financials.subtotal,
              totalDiscount: financials.totalDiscount,
              totalTax: financials.totalTax,
              grandTotal: financials.grandTotal,
              lineItems: {
                create: financials.items.map((item) => ({
                  serviceId: item.serviceId,
                  name: item.name,
                  category: item.category,
                  description: item.description,
                  quantity: item.quantity,
                  unitPrice: item.unitPrice,
                  discountType: item.discountType,
                  discountValue: item.discountValue,
                  discountAmount: item.discountAmount,
                  taxApplicable: item.taxApplicable,
                  taxRate: item.taxRate,
                  taxAmount: item.taxAmount,
                  lineSubtotal: item.lineSubtotal,
                  lineTotal: item.lineTotal,
                  sortOrder: item.sortOrder,
                })),
              },
            }
          : {}),
        ...(canVersionEdit
          ? {
              currentVersion: nextVersionNumber,
              status: 'draft',
              sentAt: null,
              viewedAt: null,
              rejectedAt: null,
              rejectionReason: null,
            }
          : {}),
      },
      include: PROPOSAL_INCLUDE,
    });

    if (canVersionEdit) {
      await tx.proposalVersion.create({
        data: {
          proposalId: updated.id,
          versionNumber: nextVersionNumber,
          snapshotData: buildProposalSnapshotData({
            ...updated,
            changeReason: cleanChangeReason,
          }) as Prisma.InputJsonValue,
          createdById: ctx.userId,
          changeReason: cleanChangeReason,
        },
      });
    }

    await recordProposalAuditTx(
      tx,
      ctx,
      canVersionEdit ? 'PROPOSAL_VERSION_CREATED' : 'PROPOSAL_UPDATED',
      'Proposal',
      updated.id,
      {
        version: existing.currentVersion,
        status: existing.status,
        grandTotal: Number(existing.grandTotal),
      },
      {
        version: updated.currentVersion,
        status: updated.status,
        grandTotal: Number(updated.grandTotal),
        changeReason: canVersionEdit ? cleanChangeReason : null,
      }
    );

    return serializeProposal(updated);
  });
}

export async function duplicateProposalService(
  ctx: ProposalActorContext,
  proposalId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  if (ctx.userRole === 'Operation' || ctx.userRole === 'Operations') {
    throw new ProposalWorkflowError(
      'Operation role does not have permission to duplicate proposals.',
      403,
      'PROPOSAL_MUTATION_FORBIDDEN'
    );
  }

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const source = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: { lineItems: { orderBy: { sortOrder: 'asc' } } },
    });

    if (!source) {
      throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: source.createdById,
      assignedSalespersonId: source.assignedSalespersonId,
      status: source.status,
      action: 'read',
    });

    const financials = calculateProposalFinancials(
      source.lineItems.map((li) => ({
        serviceId: li.serviceId,
        name: li.name,
        category: li.category,
        description: li.description,
        quantity: Number(li.quantity),
        unitPrice: Number(li.unitPrice),
        discountType: li.discountType as 'percentage' | 'fixed',
        discountValue: Number(li.discountValue),
        taxApplicable: Boolean(li.taxApplicable),
        taxRate: Number(li.taxRate),
        sortOrder: li.sortOrder,
      }))
    );

    const settings = await tx.proposalSettings.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { defaultValidityDays: true },
    });
    const validityDays = settings?.defaultValidityDays ?? 15;
    const now = new Date();
    const validUntil = new Date(
      now.getTime() + validityDays * 24 * 60 * 60 * 1000
    );

    const proposalNumber = await allocateProposalNumberTx(
      tx,
      ctx.organizationId,
      now.getFullYear()
    );

    const assignedRep = canAssignProposalsToOthers(ctx.userRole)
      ? source.assignedSalespersonId ?? ctx.userId
      : ctx.userId;

    const duplicated = await tx.proposal.create({
      data: {
        organizationId: ctx.organizationId,
        proposalNumber,
        title: `${source.title} (Copy)`,
        clientName: source.clientName,
        contactPerson: source.contactPerson,
        clientEmail: source.clientEmail,
        clientPhone: source.clientPhone,
        clientAddress: source.clientAddress,
        leadId: source.leadId,
        assignedSalespersonId: assignedRep,
        createdById: ctx.userId,
        templateId: source.templateId,
        proposalDate: now,
        validUntil,
        status: 'draft',
        subtotal: financials.subtotal,
        totalDiscount: financials.totalDiscount,
        totalTax: financials.totalTax,
        grandTotal: financials.grandTotal,
        currency: source.currency,
        executiveSummary: source.executiveSummary,
        clientRequirements: source.clientRequirements,
        scopeOfWork: source.scopeOfWork,
        deliverables: source.deliverables,
        timeline: source.timeline,
        paymentTerms: source.paymentTerms,
        termsAndConditions: source.termsAndConditions,
        internalNotes: source.internalNotes,
        currentVersion: 1,
        lineItems: {
          create: financials.items.map((item) => ({
            serviceId: item.serviceId,
            name: item.name,
            category: item.category,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountType: item.discountType,
            discountValue: item.discountValue,
            discountAmount: item.discountAmount,
            taxApplicable: item.taxApplicable,
            taxRate: item.taxRate,
            taxAmount: item.taxAmount,
            lineSubtotal: item.lineSubtotal,
            lineTotal: item.lineTotal,
            sortOrder: item.sortOrder,
          })),
        },
      },
      include: PROPOSAL_INCLUDE,
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_DUPLICATED',
      'Proposal',
      duplicated.id,
      { sourceProposalId: source.id, sourceProposalNumber: source.proposalNumber },
      { proposalNumber: duplicated.proposalNumber }
    );

    return serializeProposal(duplicated);
  });
}

export async function deleteProposalService(
  ctx: ProposalActorContext,
  proposalId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  if (!canDeleteProposalsByRole(ctx.userRole)) {
    throw new ProposalWorkflowError(
      'You do not have permission to delete proposals.',
      403,
      'PROPOSAL_DELETE_FORBIDDEN'
    );
  }

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      select: {
        id: true,
        proposalNumber: true,
        status: true,
        createdById: true,
        assignedSalespersonId: true,
      },
    });

    if (!existing) {
      throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: existing.createdById,
      assignedSalespersonId: existing.assignedSalespersonId,
      status: existing.status,
      action: 'delete',
    });

    if (existing.status !== 'draft') {
      throw new ProposalWorkflowError(
        'Only draft proposals can be deleted. Cancel or archive sent proposals instead.',
        409,
        'ONLY_DRAFT_DELETABLE'
      );
    }

    const claimed = await tx.proposal.updateMany({
      where: {
        id: existing.id,
        organizationId: ctx.organizationId,
        status: 'draft',
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });

    if (claimed.count !== 1) {
      throw new ProposalWorkflowError(
        'Proposal could not be deleted because its status changed concurrently.',
        409,
        'PROPOSAL_STATE_CONFLICT'
      );
    }

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_DELETED',
      'Proposal',
      existing.id,
      { proposalNumber: existing.proposalNumber, status: existing.status },
      { deleted: true }
    );

    return { deleted: true, id: existing.id };
  });
}

export async function submitProposalForApprovalService(
  ctx: ProposalActorContext,
  proposalId: string,
  input: { reviewerId?: string | null; notes?: string },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: PROPOSAL_INCLUDE,
    });

    if (!existing) {
      throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const creatorRoleName = await resolveCreatorRoleNameTx(
      tx,
      existing.createdById,
      ctx.organizationId,
      ctx.userRole
    );

    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: existing.createdById,
      assignedSalespersonId: existing.assignedSalespersonId,
      status: existing.status,
      creatorRoleName,
      action: 'mutate',
    });

    assertValidProposalTransition(
      existing.status as ProposalLifecycleStatus,
      'pending_approval'
    );

    if (input.reviewerId && input.reviewerId === ctx.userId) {
      throw new ProposalWorkflowError(
        'You cannot assign yourself as the independent approval reviewer.',
        400,
        'SELF_REVIEWER_FORBIDDEN'
      );
    }

    await validateOrganizationReferencesTx(tx, ctx.organizationId, {
      reviewerId: input.reviewerId,
      requireReviewerRole: Boolean(input.reviewerId),
    });

    const activePendingCount = await tx.proposalApproval.count({
      where: { proposalId: existing.id, status: 'pending' },
    });
    if (activePendingCount > 0) {
      throw new ProposalWorkflowError(
        'An active approval request is already pending for this proposal.',
        409,
        'APPROVAL_ALREADY_PENDING'
      );
    }

    // Atomic conditional state claim prevents duplicate approval creation under concurrency
    const claimed = await tx.proposal.updateMany({
      where: {
        id: existing.id,
        organizationId: ctx.organizationId,
        status: 'draft',
        deletedAt: null,
      },
      data: { status: 'pending_approval' },
    });

    if (claimed.count !== 1) {
      throw new ProposalWorkflowError(
        'Proposal has already been submitted for approval or changed status concurrently.',
        409,
        'PROPOSAL_APPROVAL_CONFLICT'
      );
    }

    const approval = await tx.proposalApproval.create({
      data: {
        proposalId: existing.id,
        requestedById: ctx.userId,
        reviewerId: input.reviewerId ?? null,
        status: 'pending',
        reviewerNotes: input.notes ?? null,
      },
    });

    const updated = await tx.proposal.findFirst({
      where: { id: existing.id, organizationId: ctx.organizationId },
      include: PROPOSAL_INCLUDE,
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_SUBMITTED_FOR_APPROVAL',
      'Proposal',
      existing.id,
      { status: existing.status },
      { status: 'pending_approval', approvalId: approval.id }
    );

    return {
      proposal: serializeProposal(updated),
      approval,
    };
  });
}

export async function transitionProposalStatusService(
  ctx: ProposalActorContext,
  proposalId: string,
  nextStatus: ProposalLifecycleStatus,
  rejectionReason?: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: PROPOSAL_INCLUDE,
    });

    if (!existing) {
      throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
    }

    const creatorRoleName = await resolveCreatorRoleNameTx(
      tx,
      existing.createdById,
      ctx.organizationId,
      ctx.userRole
    );

    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: existing.createdById,
      assignedSalespersonId: existing.assignedSalespersonId,
      status: existing.status,
      creatorRoleName,
      action: 'mutate',
    });

    if (nextStatus === 'pending_approval' || nextStatus === 'approved') {
      throw new ProposalWorkflowError(
        'Use dedicated approval endpoints for submitting or approving proposals.',
        400,
        'USE_APPROVAL_ENDPOINT'
      );
    }

    if (existing.status === 'rejected' && nextStatus === 'draft' && existing.sentAt) {
      throw new ProposalWorkflowError(
        'Client-rejected proposals that were previously sent must be revised with createNewVersion=true to preserve historical snapshots.',
        409,
        'PROPOSAL_VERSION_REQUIRED'
      );
    }

    assertValidProposalTransition(
      existing.status as ProposalLifecycleStatus,
      nextStatus,
      rejectionReason
    );

    const now = new Date();
    let targetVersionNumber = existing.currentVersion;

    if (nextStatus === 'sent') {
      const existingVersion = await tx.proposalVersion.findUnique({
        where: {
          proposalId_versionNumber: {
            proposalId: existing.id,
            versionNumber: existing.currentVersion,
          },
        },
      });

      if (!existingVersion) {
        await tx.proposalVersion.create({
          data: {
            proposalId: existing.id,
            versionNumber: existing.currentVersion,
            snapshotData: buildProposalSnapshotData({
              ...existing,
              status: 'sent',
              sentAt: now,
              changeReason: 'Initial sent snapshot',
            }) as Prisma.InputJsonValue,
            createdById: ctx.userId,
            changeReason: 'Initial sent snapshot',
          },
        });
      } else if ((existingVersion.snapshotData as any)?.status !== 'sent') {
        const latestVersionRow = await tx.proposalVersion.findFirst({
          where: { proposalId: existing.id },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        });
        targetVersionNumber =
          Math.max(existing.currentVersion, latestVersionRow?.versionNumber ?? 0) + 1;

        const sentReason = existingVersion.changeReason || 'Sent revised proposal to client';
        await tx.proposalVersion.create({
          data: {
            proposalId: existing.id,
            versionNumber: targetVersionNumber,
            snapshotData: buildProposalSnapshotData({
              ...existing,
              status: 'sent',
              sentAt: now,
              changeReason: sentReason,
            }) as Prisma.InputJsonValue,
            createdById: ctx.userId,
            changeReason: sentReason,
          },
        });
      }
    }

    // Cancel any open pending approval requests atomically when proposal is cancelled
    if (nextStatus === 'cancelled' && existing.status === 'pending_approval') {
      await tx.proposalApproval.updateMany({
        where: { proposalId: existing.id, status: 'pending' },
        data: {
          status: 'cancelled',
          reviewerId: ctx.userId,
          reviewedAt: now,
          rejectionReason:
            rejectionReason?.trim() || 'Proposal cancelled before approval decision',
        },
      });
    }

    const claimed = await tx.proposal.updateMany({
      where: {
        id: existing.id,
        organizationId: ctx.organizationId,
        status: existing.status,
        deletedAt: null,
      },
      data: {
        status: nextStatus,
        currentVersion: targetVersionNumber,
        ...(nextStatus === 'sent' ? { sentAt: existing.sentAt ?? now } : {}),
        ...(nextStatus === 'viewed' ? { viewedAt: existing.viewedAt ?? now } : {}),
        ...(nextStatus === 'accepted' ? { acceptedAt: now } : {}),
        ...(nextStatus === 'rejected'
          ? { rejectedAt: now, rejectionReason: rejectionReason?.trim() }
          : {}),
        ...(nextStatus === 'draft' && existing.status === 'rejected'
          ? { rejectedAt: null, rejectionReason: null }
          : {}),
      },
    });

    if (claimed.count !== 1) {
      throw new ProposalWorkflowError(
        'Proposal status changed concurrently. Refresh and retry.',
        409,
        'PROPOSAL_STATE_CONFLICT'
      );
    }

    const updated = await tx.proposal.findFirst({
      where: { id: existing.id, organizationId: ctx.organizationId },
      include: PROPOSAL_INCLUDE,
    });

    const auditAction =
      nextStatus === 'draft' && existing.status === 'rejected'
        ? 'PROPOSAL_REOPENED_FROM_REJECTION'
        : 'PROPOSAL_STATUS_CHANGED';

    await recordProposalAuditTx(
      tx,
      ctx,
      auditAction,
      'Proposal',
      existing.id,
      { status: existing.status },
      { status: nextStatus, rejectionReason: rejectionReason ?? null }
    );

    return serializeProposal(updated);
  });
}

// -------------------------------------------------------------
// Approvals
// -------------------------------------------------------------

export async function listProposalApprovalsService(
  ctx: ProposalActorContext,
  status?: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const proposalScopeWhere = buildProposalVisibilityScopeWhere(ctx);

  const rows = await db.proposalApproval.findMany({
    where: {
      proposal: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        ...proposalScopeWhere,
      },
      ...(status && status !== 'all' ? { status } : {}),
    },
    include: {
      proposal: {
        include: {
          assignedSalesperson: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          lineItems: { orderBy: { sortOrder: 'asc' } },
        },
      },
      requestedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
    orderBy: { requestedAt: 'desc' },
  });

  return rows.map((row) => ({
    id: row.id,
    proposalId: row.proposalId,
    proposalNumber: row.proposal.proposalNumber,
    proposalTitle: row.proposal.title,
    clientName: row.proposal.clientName,
    proposalAmount: Number(row.proposal.grandTotal),
    subtotal: Number(row.proposal.subtotal),
    totalDiscount: Number(row.proposal.totalDiscount),
    discountPercent:
      Number(row.proposal.subtotal) > 0
        ? Math.round(
            ((Number(row.proposal.totalDiscount) / Number(row.proposal.subtotal)) * 100) *
              100
          ) / 100
        : 0,
    salespersonName: row.proposal.assignedSalesperson
      ? `${row.proposal.assignedSalesperson.firstName} ${row.proposal.assignedSalesperson.lastName}`.trim()
      : 'Unassigned',
    requestedById: row.requestedById,
    requestedBy: row.requestedBy,
    reviewerId: row.reviewerId,
    reviewer: row.reviewer,
    status: row.status,
    requestedAt: row.requestedAt.toISOString(),
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewerNotes: row.reviewerNotes ?? null,
    rejectionReason: row.rejectionReason ?? null,
    lineItems: row.proposal.lineItems.map(serializeLineItem),
  }));
}

export async function getProposalApprovalByIdService(
  ctx: ProposalActorContext,
  approvalId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const row = await db.proposalApproval.findFirst({
    where: {
      id: approvalId,
      proposal: {
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
    },
    include: {
      proposal: { include: PROPOSAL_INCLUDE },
      requestedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  if (!row) {
    throw new ProposalWorkflowError(
      'Approval request not found.',
      404,
      'APPROVAL_NOT_FOUND'
    );
  }

  assertProposalRecordAccess({
    userId: ctx.userId,
    userRole: ctx.userRole,
    createdById: row.proposal.createdById,
    assignedSalespersonId: row.proposal.assignedSalespersonId,
    status: row.proposal.status,
    action: 'read',
  });

  return {
    ...row,
    requestedAt: row.requestedAt.toISOString(),
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    proposal: serializeProposal(row.proposal),
  };
}

export async function decideProposalApprovalService(
  ctx: ProposalActorContext,
  approvalId: string,
  decision: 'approved' | 'rejected',
  payload: { reviewerNotes?: string; rejectionReason?: string },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);

  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalApproval.findFirst({
      where: {
        id: approvalId,
        proposal: {
          organizationId: ctx.organizationId,
          deletedAt: null,
        },
      },
      include: { proposal: true },
    });

    if (!existing) {
      throw new ProposalWorkflowError(
        'Approval request not found.',
        404,
        'APPROVAL_NOT_FOUND'
      );
    }

    assertApprovalDecisionAllowed({
      approvalStatus: existing.status,
      requestedById: existing.requestedById,
      reviewerId: ctx.userId,
      reviewerRole: ctx.userRole,
      isRejection: decision === 'rejected',
      rejectionReason: payload.rejectionReason,
    });

    assertValidProposalTransition(
      existing.proposal.status as ProposalLifecycleStatus,
      decision,
      payload.rejectionReason
    );

    const now = new Date();

    // Atomic conditional approval claim: prevents two concurrent reviewers from both succeeding
    const claimedApproval = await tx.proposalApproval.updateMany({
      where: {
        id: existing.id,
        status: 'pending',
      },
      data: {
        status: decision,
        reviewerId: ctx.userId,
        reviewedAt: now,
        reviewerNotes: payload.reviewerNotes ?? existing.reviewerNotes,
        rejectionReason:
          decision === 'rejected' ? payload.rejectionReason?.trim() : null,
      },
    });

    if (claimedApproval.count !== 1) {
      throw new ProposalWorkflowError(
        'This approval request has already been decided.',
        409,
        'APPROVAL_ALREADY_DECIDED'
      );
    }

    // Atomic conditional proposal update: ensures proposal remained pending_approval
    const claimedProposal = await tx.proposal.updateMany({
      where: {
        id: existing.proposalId,
        organizationId: ctx.organizationId,
        status: 'pending_approval',
        deletedAt: null,
      },
      data: {
        status: decision,
        ...(decision === 'rejected'
          ? {
              rejectedAt: now,
              rejectionReason: payload.rejectionReason?.trim(),
            }
          : {}),
      },
    });

    if (claimedProposal.count !== 1) {
      throw new ProposalWorkflowError(
        'Proposal status changed concurrently before approval decision completed.',
        409,
        'PROPOSAL_STATE_CONFLICT'
      );
    }

    await recordProposalAuditTx(
      tx,
      ctx,
      decision === 'approved' ? 'PROPOSAL_APPROVED' : 'PROPOSAL_REJECTED',
      'ProposalApproval',
      existing.id,
      { status: existing.status, proposalStatus: existing.proposal.status },
      {
        status: decision,
        proposalId: existing.proposalId,
        rejectionReason: payload.rejectionReason ?? null,
      }
    );

    return {
      ...existing,
      status: decision,
      reviewerId: ctx.userId,
      reviewedAt: now,
      reviewerNotes: payload.reviewerNotes ?? existing.reviewerNotes,
      rejectionReason:
        decision === 'rejected' ? payload.rejectionReason?.trim() : null,
    };
  });
}

// -------------------------------------------------------------
// Versions
// -------------------------------------------------------------

export async function listProposalVersionsService(
  ctx: ProposalActorContext,
  proposalId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const proposal = await db.proposal.findFirst({
    where: {
      id: proposalId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: {
      id: true,
      createdById: true,
      assignedSalespersonId: true,
      status: true,
    },
  });
  if (!proposal) {
    throw new ProposalWorkflowError('Proposal not found.', 404, 'PROPOSAL_NOT_FOUND');
  }

  assertProposalRecordAccess({
    userId: ctx.userId,
    userRole: ctx.userRole,
    createdById: proposal.createdById,
    assignedSalespersonId: proposal.assignedSalespersonId,
    status: proposal.status,
    action: 'read',
  });

  return db.proposalVersion.findMany({
    where: { proposalId },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
    orderBy: { versionNumber: 'desc' },
  });
}

export async function getProposalVersionByIdService(
  ctx: ProposalActorContext,
  proposalId: string,
  versionId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const version = await db.proposalVersion.findFirst({
    where: {
      id: versionId,
      proposalId,
      proposal: {
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
    },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      proposal: {
        select: {
          createdById: true,
          assignedSalespersonId: true,
          status: true,
        },
      },
    },
  });
  if (!version) {
    throw new ProposalWorkflowError('Proposal version not found.', 404, 'VERSION_NOT_FOUND');
  }

  assertProposalRecordAccess({
    userId: ctx.userId,
    userRole: ctx.userRole,
    createdById: version.proposal.createdById,
    assignedSalespersonId: version.proposal.assignedSalespersonId,
    status: version.proposal.status,
    action: 'read',
  });

  return version;
}

// -------------------------------------------------------------
// Service Catalogue
// -------------------------------------------------------------

export async function listProposalServicesService(
  ctx: ProposalActorContext,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const rows = await db.proposalServiceCatalog.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
  });
  return rows.map((r) => ({
    ...r,
    defaultPrice: Number(r.defaultPrice),
    defaultTaxRate: Number(r.defaultTaxRate),
  }));
}

export async function createProposalServiceCatalogItem(
  ctx: ProposalActorContext,
  input: {
    name: string;
    category: string;
    description?: string | null;
    defaultPrice: number;
    taxApplicable: boolean;
    defaultTaxRate: number;
    isActive: boolean;
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const created = await tx.proposalServiceCatalog.create({
      data: {
        organizationId: ctx.organizationId,
        name: input.name,
        category: input.category,
        description: input.description ?? null,
        defaultPrice: input.defaultPrice,
        taxApplicable: input.taxApplicable,
        defaultTaxRate: input.taxApplicable ? input.defaultTaxRate : 0,
        isActive: input.isActive,
        createdById: ctx.userId,
      },
    });
    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_SERVICE_CREATED',
      'ProposalServiceCatalog',
      created.id,
      undefined,
      { name: created.name, category: created.category }
    );
    return {
      ...created,
      defaultPrice: Number(created.defaultPrice),
      defaultTaxRate: Number(created.defaultTaxRate),
    };
  });
}

export async function updateProposalServiceCatalogItem(
  ctx: ProposalActorContext,
  serviceId: string,
  input: Partial<{
    name: string;
    category: string;
    description: string | null;
    defaultPrice: number;
    taxApplicable: boolean;
    defaultTaxRate: number;
    isActive: boolean;
  }>,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalServiceCatalog.findFirst({
      where: { id: serviceId, organizationId: ctx.organizationId },
    });
    if (!existing) {
      throw new ProposalWorkflowError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    const updated = await tx.proposalServiceCatalog.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.defaultPrice !== undefined ? { defaultPrice: input.defaultPrice } : {}),
        ...(input.taxApplicable !== undefined
          ? { taxApplicable: input.taxApplicable }
          : {}),
        ...(input.defaultTaxRate !== undefined
          ? {
              defaultTaxRate:
                input.taxApplicable === false ? 0 : input.defaultTaxRate,
            }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_SERVICE_UPDATED',
      'ProposalServiceCatalog',
      updated.id,
      { name: existing.name, defaultPrice: Number(existing.defaultPrice) },
      { name: updated.name, defaultPrice: Number(updated.defaultPrice) }
    );

    return {
      ...updated,
      defaultPrice: Number(updated.defaultPrice),
      defaultTaxRate: Number(updated.defaultTaxRate),
    };
  });
}

export async function deleteProposalServiceCatalogItem(
  ctx: ProposalActorContext,
  serviceId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalServiceCatalog.findFirst({
      where: { id: serviceId, organizationId: ctx.organizationId },
    });
    if (!existing) {
      throw new ProposalWorkflowError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    await tx.proposalServiceCatalog.delete({
      where: { id: existing.id },
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_SERVICE_DELETED',
      'ProposalServiceCatalog',
      existing.id,
      { name: existing.name },
      { deleted: true }
    );

    return { deleted: true, id: existing.id };
  });
}

// -------------------------------------------------------------
// Templates
// -------------------------------------------------------------

export async function listProposalTemplatesService(
  ctx: ProposalActorContext,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.proposalTemplate.findMany({
    where: { organizationId: ctx.organizationId },
    orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
  });
}

export async function createProposalTemplateService(
  ctx: ProposalActorContext,
  input: {
    name: string;
    category: string;
    description?: string | null;
    templateContent: Record<string, unknown>;
    defaultPaymentTerms?: string | null;
    defaultValidityDays: number;
    isActive: boolean;
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const created = await tx.proposalTemplate.create({
      data: {
        organizationId: ctx.organizationId,
        name: input.name,
        category: input.category,
        description: input.description ?? null,
        templateContent: input.templateContent as Prisma.InputJsonValue,
        defaultPaymentTerms: input.defaultPaymentTerms ?? null,
        defaultValidityDays: input.defaultValidityDays,
        isActive: input.isActive,
        createdById: ctx.userId,
      },
    });
    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_TEMPLATE_CREATED',
      'ProposalTemplate',
      created.id,
      undefined,
      { name: created.name, category: created.category }
    );
    return created;
  });
}

export async function updateProposalTemplateService(
  ctx: ProposalActorContext,
  templateId: string,
  input: Partial<{
    name: string;
    category: string;
    description: string | null;
    templateContent: Record<string, unknown>;
    defaultPaymentTerms: string | null;
    defaultValidityDays: number;
    isActive: boolean;
  }>,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalTemplate.findFirst({
      where: { id: templateId, organizationId: ctx.organizationId },
    });
    if (!existing) {
      throw new ProposalWorkflowError('Template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const updated = await tx.proposalTemplate.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.templateContent !== undefined
          ? { templateContent: input.templateContent as Prisma.InputJsonValue }
          : {}),
        ...(input.defaultPaymentTerms !== undefined
          ? { defaultPaymentTerms: input.defaultPaymentTerms }
          : {}),
        ...(input.defaultValidityDays !== undefined
          ? { defaultValidityDays: input.defaultValidityDays }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_TEMPLATE_UPDATED',
      'ProposalTemplate',
      updated.id,
      { name: existing.name },
      { name: updated.name }
    );
    return updated;
  });
}

export async function deleteProposalTemplateService(
  ctx: ProposalActorContext,
  templateId: string,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalTemplate.findFirst({
      where: { id: templateId, organizationId: ctx.organizationId },
    });
    if (!existing) {
      throw new ProposalWorkflowError('Template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    await tx.proposalTemplate.delete({ where: { id: existing.id } });
    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_TEMPLATE_DELETED',
      'ProposalTemplate',
      existing.id,
      { name: existing.name },
      { deleted: true }
    );
    return { deleted: true, id: existing.id };
  });
}

// -------------------------------------------------------------
// Settings (1 active record per organization)
// -------------------------------------------------------------

export async function getProposalSettingsService(
  ctx: ProposalActorContext,
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  const existing = await db.proposalSettings.findUnique({
    where: { organizationId: ctx.organizationId },
  });

  if (existing) {
    return {
      ...existing,
      defaultTaxRate: Number(existing.defaultTaxRate),
    };
  }

  const org = await db.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { name: true, logoUrl: true, email: true, phone: true, website: true, gstin: true },
  });

  return {
    id: null,
    organizationId: ctx.organizationId,
    companyName: org?.name || 'ArthoVista Advisory Pvt. Ltd.',
    companyLogo: org?.logoUrl || '/logo.png',
    companyAddress: '',
    companyEmail: org?.email || '',
    companyPhone: org?.phone || '',
    companyWebsite: org?.website || '',
    gstin: org?.gstin || '',
    defaultValidityDays: 15,
    defaultPaymentTerms:
      '50% advance upon proposal acceptance; remaining 50% on milestone completion.',
    defaultTaxEnabled: true,
    defaultTaxRate: 18,
    numberingPrefix: 'AV-PROP',
    numberingFormat: '{PREFIX}-{YYYY}-{SEQ}',
    defaultTerms:
      '1. Government / statutory fees are billed at actuals unless specified.\n2. Timelines commence upon receipt of complete client KYC and supporting documents.',
  };
}

export async function upsertProposalSettingsService(
  ctx: ProposalActorContext,
  input: {
    companyName: string;
    companyLogo?: string | null;
    companyAddress?: string | null;
    companyEmail?: string | null;
    companyPhone?: string | null;
    companyWebsite?: string | null;
    gstin?: string | null;
    defaultValidityDays: number;
    defaultPaymentTerms?: string | null;
    defaultTaxEnabled: boolean;
    defaultTaxRate: number;
    numberingPrefix: string;
    numberingFormat: string;
    defaultTerms?: string | null;
  },
  db: typeof prisma = prisma
) {
  assertTenantContext(ctx);
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.proposalSettings.findUnique({
      where: { organizationId: ctx.organizationId },
    });

    const saved = await tx.proposalSettings.upsert({
      where: { organizationId: ctx.organizationId },
      create: {
        organizationId: ctx.organizationId,
        companyName: input.companyName,
        companyLogo: input.companyLogo ?? null,
        companyAddress: input.companyAddress ?? null,
        companyEmail: input.companyEmail || null,
        companyPhone: input.companyPhone ?? null,
        companyWebsite: input.companyWebsite ?? null,
        gstin: input.gstin ?? null,
        defaultValidityDays: input.defaultValidityDays,
        defaultPaymentTerms: input.defaultPaymentTerms ?? null,
        defaultTaxEnabled: input.defaultTaxEnabled,
        defaultTaxRate: input.defaultTaxEnabled ? input.defaultTaxRate : 0,
        numberingPrefix: input.numberingPrefix,
        numberingFormat: input.numberingFormat,
        defaultTerms: input.defaultTerms ?? null,
        updatedById: ctx.userId,
      },
      update: {
        companyName: input.companyName,
        companyLogo: input.companyLogo ?? null,
        companyAddress: input.companyAddress ?? null,
        companyEmail: input.companyEmail || null,
        companyPhone: input.companyPhone ?? null,
        companyWebsite: input.companyWebsite ?? null,
        gstin: input.gstin ?? null,
        defaultValidityDays: input.defaultValidityDays,
        defaultPaymentTerms: input.defaultPaymentTerms ?? null,
        defaultTaxEnabled: input.defaultTaxEnabled,
        defaultTaxRate: input.defaultTaxEnabled ? input.defaultTaxRate : 0,
        numberingPrefix: input.numberingPrefix,
        numberingFormat: input.numberingFormat,
        defaultTerms: input.defaultTerms ?? null,
        updatedById: ctx.userId,
      },
    });

    await recordProposalAuditTx(
      tx,
      ctx,
      'PROPOSAL_SETTINGS_UPDATED',
      'ProposalSettings',
      saved.id,
      existing
        ? {
            numberingPrefix: existing.numberingPrefix,
            defaultValidityDays: existing.defaultValidityDays,
          }
        : undefined,
      {
        numberingPrefix: saved.numberingPrefix,
        defaultValidityDays: saved.defaultValidityDays,
      }
    );

    return {
      ...saved,
      defaultTaxRate: Number(saved.defaultTaxRate),
    };
  });
}
