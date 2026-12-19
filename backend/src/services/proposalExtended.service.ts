import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import {
  assertProposalRecordAccess,
  ProposalWorkflowError,
} from './proposalWorkflow.service';
import type { ProposalActorContext } from './proposalMaker.service';

// -------------------------------------------------------------
// Follow-Ups
// -------------------------------------------------------------

export async function listProposalFollowUpsService(
  ctx: ProposalActorContext,
  filter: { status?: string; proposalId?: string } = {},
  db: typeof prisma = prisma
) {
  return db.proposalFollowUp.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(filter.status && filter.status !== 'all' ? { status: filter.status } : {}),
      ...(filter.proposalId ? { proposalId: filter.proposalId } : {}),
    },
    orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
  });
}

export async function createProposalFollowUpService(
  ctx: ProposalActorContext,
  input: {
    proposalId: string;
    assignedToId?: string;
    dueDate: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    notes: string;
  },
  db: typeof prisma = prisma
) {
  const proposal = await db.proposal.findFirst({
    where: {
      id: input.proposalId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true, createdById: true, assignedSalespersonId: true, status: true },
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
    action: 'mutate',
  });

  return db.proposalFollowUp.create({
    data: {
      organizationId: ctx.organizationId,
      proposalId: proposal.id,
      assignedToId: input.assignedToId || ctx.userId,
      dueDate: new Date(input.dueDate),
      priority: input.priority,
      status: 'pending',
      notes: input.notes.trim(),
      createdById: ctx.userId,
    },
  });
}

export async function updateProposalFollowUpService(
  ctx: ProposalActorContext,
  followUpId: string,
  input: {
    dueDate?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    status?: 'pending' | 'completed' | 'cancelled';
    notes?: string;
    assignedToId?: string;
  },
  db: typeof prisma = prisma
) {
  const existing = await db.proposalFollowUp.findFirst({
    where: { id: followUpId, organizationId: ctx.organizationId },
  });
  if (!existing) {
    throw new ProposalWorkflowError('Follow-up not found.', 404, 'FOLLOWUP_NOT_FOUND');
  }

  return db.proposalFollowUp.update({
    where: { id: existing.id },
    data: {
      ...(input.dueDate ? { dueDate: new Date(input.dueDate) } : {}),
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.status === 'completed' ? { completedAt: new Date() } : {}),
      ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
      ...(input.assignedToId ? { assignedToId: input.assignedToId } : {}),
    },
  });
}

// -------------------------------------------------------------
// Negotiations
// -------------------------------------------------------------

export async function upsertProposalNegotiationService(
  ctx: ProposalActorContext,
  proposalId: string,
  input: {
    status: 'open' | 'awaiting_client' | 'agreed' | 'closed';
    clientRequestedAmount: number;
    proposedDiscountPercent: number;
    revisedAmount: number;
    reason?: string;
    notes?: string;
    historyEntry?: {
      type: string;
      note: string;
      amountSnapshot?: number;
    };
  },
  db: typeof prisma = prisma
) {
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
      grandTotal: true,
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
    action: 'mutate',
  });

  const existing = await db.proposalNegotiation.findUnique({
    where: { proposalId: proposal.id },
  });
  const currentHistory = Array.isArray(existing?.history) ? existing.history : [];
  const nextHistory = input.historyEntry
    ? [
        {
          id: `neg-${Date.now()}`,
          actorId: ctx.userId,
          timestamp: new Date().toISOString(),
          ...input.historyEntry,
        },
        ...currentHistory,
      ]
    : currentHistory;

  return db.proposalNegotiation.upsert({
    where: { proposalId: proposal.id },
    create: {
      organizationId: ctx.organizationId,
      proposalId: proposal.id,
      status: input.status,
      originalAmount: Number(proposal.grandTotal),
      clientRequestedAmount: input.clientRequestedAmount,
      proposedDiscountPercent: input.proposedDiscountPercent,
      revisedAmount: input.revisedAmount,
      reason: input.reason ?? null,
      notes: input.notes ?? null,
      history: nextHistory as Prisma.InputJsonValue,
      lastInteractionAt: new Date(),
      updatedById: ctx.userId,
    },
    update: {
      status: input.status,
      clientRequestedAmount: input.clientRequestedAmount,
      proposedDiscountPercent: input.proposedDiscountPercent,
      revisedAmount: input.revisedAmount,
      reason: input.reason ?? existing?.reason ?? null,
      notes: input.notes ?? existing?.notes ?? null,
      history: nextHistory as Prisma.InputJsonValue,
      lastInteractionAt: new Date(),
      updatedById: ctx.userId,
    },
  });
}

// -------------------------------------------------------------
// Notifications
// -------------------------------------------------------------

export async function listProposalNotificationsService(
  ctx: ProposalActorContext,
  category?: string,
  db: typeof prisma = prisma
) {
  return db.proposalNotification.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(category && category !== 'all' ? { category } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function markProposalNotificationReadService(
  ctx: ProposalActorContext,
  notificationId: string,
  db: typeof prisma = prisma
) {
  const existing = await db.proposalNotification.findFirst({
    where: { id: notificationId, organizationId: ctx.organizationId },
  });
  if (!existing) {
    throw new ProposalWorkflowError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return db.proposalNotification.update({
    where: { id: existing.id },
    data: { isRead: true },
  });
}

// -------------------------------------------------------------
// Date-Filtered Analytics
// -------------------------------------------------------------

export async function getProposalAnalyticsService(
  ctx: ProposalActorContext,
  query: { dateFrom?: string; dateTo?: string } = {},
  db: typeof prisma = prisma
) {
  const proposals = await db.proposal.findMany({
    where: {
      organizationId: ctx.organizationId,
      deletedAt: null,
      ...(query.dateFrom || query.dateTo
        ? {
            proposalDate: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(`${query.dateTo}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      status: true,
      grandTotal: true,
      assignedSalespersonId: true,
      lineItems: { select: { category: true, lineTotal: true } },
    },
  });

  let totalValue = 0;
  let acceptedCount = 0;
  let rejectedCount = 0;
  let acceptedValue = 0;
  const serviceTotals: Record<string, number> = {};

  for (const p of proposals) {
    const val = Number(p.grandTotal || 0);
    totalValue += val;
    if (p.status === 'accepted') {
      acceptedCount += 1;
      acceptedValue += val;
    }
    if (p.status === 'rejected') rejectedCount += 1;
    for (const li of p.lineItems || []) {
      const cat = li.category || 'General';
      serviceTotals[cat] = Math.round(((serviceTotals[cat] || 0) + Number(li.lineTotal || 0)) * 100) / 100;
    }
  }

  const decided = acceptedCount + rejectedCount;
  return {
    totalProposals: proposals.length,
    totalValue: Math.round(totalValue * 100) / 100,
    acceptedValue: Math.round(acceptedValue * 100) / 100,
    acceptedCount,
    rejectedCount,
    conversionRate: decided > 0 ? Math.round((acceptedCount / decided) * 10000) / 100 : 0,
    serviceTotals,
  };
}
