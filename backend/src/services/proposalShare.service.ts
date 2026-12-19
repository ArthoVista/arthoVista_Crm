import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { hashPublicShareToken } from '../utils/proposalSecurity';
import {
  assertProposalRecordAccess,
  ProposalWorkflowError,
} from './proposalWorkflow.service';
import type { ProposalActorContext } from './proposalMaker.service';

export interface PublicProposalPayload {
  proposalNumber: string;
  versionNumber: number;
  title: string;
  status: string;
  clientName: string;
  proposalDate: string;
  validUntil: string;
  executiveSummary: string | null;
  clientRequirements: string | null;
  scopeOfWork: string | null;
  deliverables: string | null;
  timeline: string | null;
  paymentTerms: string | null;
  termsAndConditions: string | null;
  subtotal: number;
  totalDiscount: number;
  totalTax: number;
  grandTotal: number;
  currency: string;
  expiresAt: string;
  lineItems: Array<{
    name: string;
    category: string | null;
    description: string | null;
    quantity: number;
    unitPrice: number;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    taxApplicable: boolean;
    taxRate: number;
    taxAmount: number;
    lineSubtotal: number;
    lineTotal: number;
  }>;
}

/**
 * Generates a 256-bit cryptographically random raw share token.
 * Only its SHA-256 hex digest is persisted in PostgreSQL.
 */
export function generateServerShareToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return { rawToken, tokenHash: hashPublicShareToken(rawToken) };
}

/**
 * Builds an explicit allowlisted public payload containing zero internal CRM IDs,
 * employee emails, approval records, internal comments, or credentials.
 */
export function buildPublicProposalPayload(
  snapshot: Record<string, any>,
  expiresAt: Date | string,
  versionNumber: number
): PublicProposalPayload {
  const items = Array.isArray(snapshot.lineItems) ? snapshot.lineItems : [];
  return {
    proposalNumber: String(snapshot.proposalNumber || ''),
    versionNumber,
    title: String(snapshot.title || ''),
    status: String(snapshot.status || 'sent'),
    clientName: String(snapshot.clientName || ''),
    proposalDate: String(snapshot.proposalDate || ''),
    validUntil: String(snapshot.validUntil || ''),
    executiveSummary: snapshot.executiveSummary ?? null,
    clientRequirements: snapshot.clientRequirements ?? null,
    scopeOfWork: snapshot.scopeOfWork ?? null,
    deliverables: snapshot.deliverables ?? null,
    timeline: snapshot.timeline ?? null,
    paymentTerms: snapshot.paymentTerms ?? null,
    termsAndConditions: snapshot.termsAndConditions ?? null,
    subtotal: Number(snapshot.subtotal ?? 0),
    totalDiscount: Number(snapshot.totalDiscount ?? 0),
    totalTax: Number(snapshot.totalTax ?? 0),
    grandTotal: Number(snapshot.grandTotal ?? 0),
    currency: String(snapshot.currency || 'INR'),
    expiresAt: expiresAt instanceof Date ? expiresAt.toISOString() : String(expiresAt),
    lineItems: items.map((li: any) => ({
      name: String(li.name || ''),
      category: li.category ?? null,
      description: li.description ?? null,
      quantity: Number(li.quantity ?? 0),
      unitPrice: Number(li.unitPrice ?? 0),
      discountType: String(li.discountType || 'percentage'),
      discountValue: Number(li.discountValue ?? 0),
      discountAmount: Number(li.discountAmount ?? 0),
      taxApplicable: Boolean(li.taxApplicable),
      taxRate: Number(li.taxRate ?? 0),
      taxAmount: Number(li.taxAmount ?? 0),
      lineSubtotal: Number(li.lineSubtotal ?? 0),
      lineTotal: Number(li.lineTotal ?? 0),
    })),
  };
}

export async function createProposalShareLinkService(
  ctx: ProposalActorContext,
  proposalId: string,
  input: { versionNumber?: number; expiresInDays?: number },
  db: typeof prisma = prisma
) {
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const proposal = await tx.proposal.findFirst({
      where: {
        id: proposalId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      select: {
        id: true,
        organizationId: true,
        createdById: true,
        assignedSalespersonId: true,
        status: true,
        currentVersion: true,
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

    const targetVersion = input.versionNumber ?? proposal.currentVersion;
    const versionRow = await tx.proposalVersion.findUnique({
      where: {
        proposalId_versionNumber: {
          proposalId: proposal.id,
          versionNumber: targetVersion,
        },
      },
      select: { id: true, versionNumber: true },
    });
    if (!versionRow) {
      throw new ProposalWorkflowError(
        `Version v${targetVersion} snapshot not found. Send or snapshot the proposal before sharing.`,
        409,
        'VERSION_SNAPSHOT_REQUIRED'
      );
    }

    const expiresInDays = Math.min(365, Math.max(1, input.expiresInDays ?? 14));
    const expiresAt = new Date(Date.now() + expiresInDays * 86400000);
    const { rawToken, tokenHash } = generateServerShareToken();

    const created = await tx.proposalShareLink.create({
      data: {
        proposalId: proposal.id,
        organizationId: ctx.organizationId,
        versionNumber: targetVersion,
        tokenHash,
        status: 'active',
        expiresAt,
        createdById: ctx.userId,
      },
      select: {
        id: true,
        proposalId: true,
        versionNumber: true,
        status: true,
        expiresAt: true,
        viewCount: true,
        downloadCount: true,
        createdAt: true,
      },
    });

    // Return rawToken once at creation time only; never stored in DB or returned on list endpoints
    return {
      ...created,
      rawToken,
      publicPath: `/public/proposal/${rawToken}`,
    };
  });
}

export async function revokeProposalShareLinkService(
  ctx: ProposalActorContext,
  linkId: string,
  db: typeof prisma = prisma
) {
  return db.$transaction(async (tx: Prisma.TransactionClient) => {
    const link = await tx.proposalShareLink.findFirst({
      where: { id: linkId, organizationId: ctx.organizationId },
      include: {
        proposal: {
          select: { createdById: true, assignedSalespersonId: true, status: true },
        },
      },
    });
    if (!link) {
      throw new ProposalWorkflowError('Share link not found.', 404, 'SHARE_LINK_NOT_FOUND');
    }
    assertProposalRecordAccess({
      userId: ctx.userId,
      userRole: ctx.userRole,
      createdById: link.proposal.createdById,
      assignedSalespersonId: link.proposal.assignedSalespersonId,
      status: link.proposal.status,
      action: 'mutate',
    });

    return tx.proposalShareLink.update({
      where: { id: link.id },
      data: { status: 'revoked', revokedAt: new Date() },
      select: { id: true, status: true, revokedAt: true },
    });
  });
}

export async function resolvePublicProposalByTokenService(
  rawToken: string,
  db: typeof prisma = prisma,
  recordView = true
): Promise<PublicProposalPayload> {
  if (!rawToken || rawToken.length < 32) {
    throw new ProposalWorkflowError('Invalid share link.', 404, 'SHARE_TOKEN_INVALID');
  }
  const tokenHash = hashPublicShareToken(rawToken);
  const link = await db.proposalShareLink.findUnique({
    where: { tokenHash },
    include: {
      proposal: {
        select: { id: true, deletedAt: true },
      },
    },
  });

  if (!link || !link.proposal || link.proposal.deletedAt) {
    throw new ProposalWorkflowError('Proposal link not found.', 404, 'SHARE_TOKEN_INVALID');
  }
  if (link.status === 'revoked') {
    throw new ProposalWorkflowError('Proposal link has been revoked.', 410, 'SHARE_TOKEN_REVOKED');
  }
  if (link.status === 'expired' || link.expiresAt.getTime() < Date.now()) {
    throw new ProposalWorkflowError('Proposal link has expired.', 410, 'SHARE_TOKEN_EXPIRED');
  }

  const versionRow = await db.proposalVersion.findUnique({
    where: {
      proposalId_versionNumber: {
        proposalId: link.proposalId,
        versionNumber: link.versionNumber,
      },
    },
    select: { snapshotData: true, versionNumber: true },
  });
  if (!versionRow) {
    throw new ProposalWorkflowError('Proposal snapshot unavailable.', 404, 'VERSION_NOT_FOUND');
  }

  if (recordView) {
    const existingLog = Array.isArray(link.accessLog) ? link.accessLog : [];
    const nextLog = [
      { action: 'viewed', at: new Date().toISOString() },
      ...existingLog.slice(0, 49),
    ];
    await db.proposalShareLink.update({
      where: { id: link.id },
      data: {
        viewCount: { increment: 1 },
        lastAccessedAt: new Date(),
        accessLog: nextLog as Prisma.InputJsonValue,
      },
    });
  }

  return buildPublicProposalPayload(
    versionRow.snapshotData as Record<string, any>,
    link.expiresAt,
    versionRow.versionNumber
  );
}
