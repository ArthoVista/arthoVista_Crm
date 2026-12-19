import prisma from '../config/prisma';
import {
  assertProposalRecordAccess,
  ProposalWorkflowError,
} from './proposalWorkflow.service';
import type { ProposalActorContext } from './proposalMaker.service';

export interface ProposalMessageProvider {
  channel: 'email' | 'whatsapp';
  send(payload: {
    recipient: string;
    subject?: string;
    message: string;
    idempotencyKey: string;
  }): Promise<{ status: 'queued_dry_run' | 'sent'; providerRef: string }>;
}

/**
 * Default safe dry-run provider: NEVER dispatches external emails or WhatsApp messages.
 * Replace via DI once SMTP / WhatsApp credentials are explicitly approved.
 */
export const DRY_RUN_MESSAGE_PROVIDER: ProposalMessageProvider = {
  channel: 'email',
  async send(payload) {
    return {
      status: 'queued_dry_run',
      providerRef: `dry-run-${payload.idempotencyKey.slice(0, 12)}`,
    };
  },
};

function isValidEmail(val: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

function isValidPhone(val: string): boolean {
  const digits = val.replace(/[^\d]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export async function dispatchProposalMessageService(
  ctx: ProposalActorContext,
  proposalId: string,
  input: {
    channel: 'email' | 'whatsapp';
    recipient: string;
    subject?: string;
    message: string;
    idempotencyKey: string;
  },
  db: typeof prisma = prisma,
  provider: ProposalMessageProvider = DRY_RUN_MESSAGE_PROVIDER
) {
  if (input.channel === 'email' && !isValidEmail(input.recipient)) {
    throw new ProposalWorkflowError('Invalid recipient email address.', 400, 'INVALID_RECIPIENT');
  }
  if (input.channel === 'whatsapp' && !isValidPhone(input.recipient)) {
    throw new ProposalWorkflowError('Invalid WhatsApp phone number.', 400, 'INVALID_RECIPIENT');
  }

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
    action: 'mutate',
  });

  // Duplicate dispatch prevention via idempotencyKey
  const existing = await db.proposalDispatchLog.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    throw new ProposalWorkflowError(
      'A message with this idempotency key has already been processed.',
      409,
      'DUPLICATE_DISPATCH'
    );
  }

  const result = await provider.send({
    recipient: input.recipient.trim(),
    subject: input.subject?.trim(),
    message: input.message.trim(),
    idempotencyKey: input.idempotencyKey,
  });

  return db.proposalDispatchLog.create({
    data: {
      organizationId: ctx.organizationId,
      proposalId: proposal.id,
      channel: input.channel,
      recipient: input.recipient.trim(),
      subject: input.subject?.trim() || null,
      idempotencyKey: input.idempotencyKey,
      status: result.status,
      attempts: 1,
      createdById: ctx.userId,
    },
  });
}
