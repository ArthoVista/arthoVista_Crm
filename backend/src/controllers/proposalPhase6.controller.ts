import { Request, Response } from 'express';
import prisma from '../config/prisma';
import {
  createProposalFollowUpService,
  getProposalAnalyticsService,
  listProposalFollowUpsService,
  listProposalNotificationsService,
  markProposalNotificationReadService,
  updateProposalFollowUpService,
  upsertProposalNegotiationService,
} from '../services/proposalExtended.service';
import { dispatchProposalMessageService } from '../services/proposalMessaging.service';
import { generateServerProposalPdfBuffer } from '../services/proposalPdf.service';
import {
  createProposalShareLinkService,
  resolvePublicProposalByTokenService,
  revokeProposalShareLinkService,
} from '../services/proposalShare.service';
import {
  assertProposalRecordAccess,
  ProposalWorkflowError,
} from '../services/proposalWorkflow.service';
import logger from '../utils/logger';
import {
  resolveCorrelationId,
  sanitizeLogMetadata,
} from '../utils/proposalSecurity';
import {
  createFollowUpSchema,
  createShareLinkSchema,
  dispatchMessageSchema,
  updateFollowUpSchema,
  upsertNegotiationSchema,
} from '../validators/proposalPhase6.validator';

function actor(req: Request) {
  return {
    userId: req.user?.id || '',
    organizationId: req.organizationId || '',
    userRole: req.userRole,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

function handleErr(err: unknown, req: Request, res: Response) {
  const requestId = resolveCorrelationId(req.headers['x-request-id']);
  if (err instanceof ProposalWorkflowError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errorCode: err.errorCode,
      requestId,
    });
  }
  const safe =
    err instanceof Error
      ? sanitizeLogMetadata({ name: err.name, message: err.message })
      : { message: 'Unknown error' };
  logger.error('Proposal Phase 6 API error', { requestId, ...safe });
  return res.status(500).json({
    success: false,
    message: 'An unexpected error occurred.',
    errorCode: 'PROPOSAL_INTERNAL_ERROR',
    requestId,
  });
}

// Public Token Viewer (Zero Auth — Strictly Allowlisted Fields)
export async function getPublicProposalByToken(req: Request, res: Response) {
  try {
    const data = await resolvePublicProposalByTokenService(String(req.params.token));
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function createShareLink(req: Request, res: Response) {
  try {
    const parsed = createShareLinkSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await createProposalShareLinkService(
      actor(req),
      String(req.params.id),
      parsed.data
    );
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function revokeShareLink(req: Request, res: Response) {
  try {
    const data = await revokeProposalShareLinkService(
      actor(req),
      String(req.params.linkId)
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function downloadVersionPdf(req: Request, res: Response) {
  try {
    const ctx = actor(req);
    const version = await prisma.proposalVersion.findFirst({
      where: {
        id: String(req.params.versionId),
        proposalId: String(req.params.id),
        proposal: { organizationId: ctx.organizationId, deletedAt: null },
      },
      include: {
        proposal: {
          select: { createdById: true, assignedSalespersonId: true, status: true },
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

    const pdf = generateServerProposalPdfBuffer({
      ...(version.snapshotData as any),
      versionNumber: version.versionNumber,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pdf.fileName}"`);
    return res.send(pdf.buffer);
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function dispatchMessage(req: Request, res: Response) {
  try {
    const parsed = dispatchMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await dispatchProposalMessageService(
      actor(req),
      String(req.params.id),
      parsed.data
    );
    return res.status(202).json({
      success: true,
      message: 'Message recorded in dry-run queue (no external message sent).',
      data,
    });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function listFollowUps(req: Request, res: Response) {
  try {
    const data = await listProposalFollowUpsService(actor(req), {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      proposalId: typeof req.query.proposalId === 'string' ? req.query.proposalId : undefined,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function createFollowUp(req: Request, res: Response) {
  try {
    const parsed = createFollowUpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await createProposalFollowUpService(actor(req), parsed.data);
    return res.status(201).json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function updateFollowUp(req: Request, res: Response) {
  try {
    const parsed = updateFollowUpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await updateProposalFollowUpService(
      actor(req),
      String(req.params.id),
      parsed.data
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function upsertNegotiation(req: Request, res: Response) {
  try {
    const parsed = upsertNegotiationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await upsertProposalNegotiationService(
      actor(req),
      String(req.params.id),
      parsed.data
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function listNotifications(req: Request, res: Response) {
  try {
    const category =
      typeof req.query.category === 'string' ? req.query.category : undefined;
    const data = await listProposalNotificationsService(actor(req), category);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function markNotificationRead(req: Request, res: Response) {
  try {
    const data = await markProposalNotificationReadService(
      actor(req),
      String(req.params.id)
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}

export async function getProposalAnalytics(req: Request, res: Response) {
  try {
    const data = await getProposalAnalyticsService(actor(req), {
      dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(err, req, res);
  }
}
