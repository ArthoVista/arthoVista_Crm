import { Request, Response, NextFunction } from 'express';
import { ProposalFinancialValidationError } from '../services/proposalFinancial.service';
import {
  createProposalService,
  createProposalServiceCatalogItem,
  createProposalTemplateService,
  decideProposalApprovalService,
  deleteProposalService,
  deleteProposalServiceCatalogItem,
  deleteProposalTemplateService,
  duplicateProposalService,
  getProposalApprovalByIdService,
  getProposalByIdService,
  getProposalOverviewService,
  getProposalSettingsService,
  getProposalVersionByIdService,
  listProposalApprovalsService,
  listProposalServicesService,
  listProposalsService,
  listProposalTemplatesService,
  listProposalVersionsService,
  submitProposalForApprovalService,
  transitionProposalStatusService,
  updateProposalService,
  updateProposalServiceCatalogItem,
  updateProposalTemplateService,
  upsertProposalSettingsService,
  type ProposalActorContext,
} from '../services/proposalMaker.service';
import { ProposalWorkflowError } from '../services/proposalWorkflow.service';
import {
  resolveCorrelationId,
  sanitizeLogMetadata,
} from '../utils/proposalSecurity';
import logger from '../utils/logger';
import {
  approveProposalSchema,
  createProposalSchema,
  createProposalServiceSchema,
  createProposalTemplateSchema,
  listProposalsQuerySchema,
  rejectProposalSchema,
  submitApprovalSchema,
  transitionProposalStatusSchema,
  updateProposalSchema,
  updateProposalServiceSchema,
  updateProposalSettingsSchema,
  updateProposalTemplateSchema,
} from '../validators/proposalMaker.validator';

function buildActorContext(req: Request): ProposalActorContext {
  return {
    userId: req.user?.id || '',
    organizationId: req.organizationId || '',
    userRole: req.userRole,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || undefined,
  };
}

function handleProposalError(err: unknown, res: Response, _next: NextFunction) {
  const requestId = resolveCorrelationId(res.req?.headers?.['x-request-id']);
  if (
    err instanceof ProposalWorkflowError ||
    err instanceof ProposalFinancialValidationError
  ) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errorCode: err.errorCode,
      requestId,
    });
  }
  const safeErr =
    err instanceof Error
      ? sanitizeLogMetadata({ name: err.name, message: err.message })
      : { message: 'Unknown error' };
  logger.error('Proposal Maker API error', { requestId, ...safeErr });
  return res.status(500).json({
    success: false,
    message: 'An unexpected error occurred while processing the proposal request.',
    errorCode: 'PROPOSAL_INTERNAL_ERROR',
    requestId,
  });
}

// -------------------------------------------------------------
// Proposals
// -------------------------------------------------------------

export async function getProposalOverview(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await getProposalOverviewService(buildActorContext(req));
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function getProposals(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = listProposalsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid proposal query parameters.',
        errors: parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
        errorCode: 'VALIDATION_FAILED',
      });
    }

    const result = await listProposalsService(buildActorContext(req), parsed.data);
    return res.json({ success: true, data: result });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function getProposalById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const proposal = await getProposalByIdService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({ success: true, data: proposal });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function createProposal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createProposalSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errors: parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
        errorCode: 'VALIDATION_FAILED',
      });
    }

    const proposal = await createProposalService(buildActorContext(req), parsed.data);
    return res.status(201).json({
      success: true,
      message: 'Proposal created successfully.',
      data: proposal,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function updateProposal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateProposalSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errors: parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
        errorCode: 'VALIDATION_FAILED',
      });
    }

    const proposal = await updateProposalService(
      buildActorContext(req),
      String(req.params.id),
      parsed.data
    );
    return res.json({
      success: true,
      message: 'Proposal updated successfully.',
      data: proposal,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function duplicateProposal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const proposal = await duplicateProposalService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.status(201).json({
      success: true,
      message: 'Proposal duplicated successfully.',
      data: proposal,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function deleteProposal(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await deleteProposalService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({
      success: true,
      message: 'Draft proposal deleted successfully.',
      data: result,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function submitProposalApproval(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = submitApprovalSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }

    const data = await submitProposalForApprovalService(
      buildActorContext(req),
      String(req.params.id),
      parsed.data
    );
    return res.status(201).json({
      success: true,
      message: 'Proposal submitted for approval.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function transitionProposalStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = transitionProposalStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Invalid status payload.',
        errorCode: 'VALIDATION_FAILED',
      });
    }

    const data = await transitionProposalStatusService(
      buildActorContext(req),
      String(req.params.id),
      parsed.data.status,
      parsed.data.rejectionReason
    );
    return res.json({
      success: true,
      message: `Proposal status updated to ${parsed.data.status}.`,
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

// -------------------------------------------------------------
// Versions
// -------------------------------------------------------------

export async function getProposalVersions(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await listProposalVersionsService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function getProposalVersionById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await getProposalVersionByIdService(
      buildActorContext(req),
      String(req.params.id),
      String(req.params.versionId)
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

// -------------------------------------------------------------
// Services
// -------------------------------------------------------------

export async function getProposalServices(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await listProposalServicesService(buildActorContext(req));
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function createProposalServiceEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createProposalServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await createProposalServiceCatalogItem(
      buildActorContext(req),
      parsed.data
    );
    return res.status(201).json({
      success: true,
      message: 'Service added to catalogue.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function updateProposalServiceEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateProposalServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await updateProposalServiceCatalogItem(
      buildActorContext(req),
      String(req.params.id),
      parsed.data
    );
    return res.json({
      success: true,
      message: 'Service updated.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function deleteProposalServiceEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await deleteProposalServiceCatalogItem(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({
      success: true,
      message: 'Service deleted.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

// -------------------------------------------------------------
// Templates
// -------------------------------------------------------------

export async function getProposalTemplates(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await listProposalTemplatesService(buildActorContext(req));
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function createProposalTemplateEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createProposalTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await createProposalTemplateService(
      buildActorContext(req),
      parsed.data
    );
    return res.status(201).json({
      success: true,
      message: 'Template created.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function updateProposalTemplateEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateProposalTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await updateProposalTemplateService(
      buildActorContext(req),
      String(req.params.id),
      parsed.data
    );
    return res.json({
      success: true,
      message: 'Template updated.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function deleteProposalTemplateEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await deleteProposalTemplateService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({
      success: true,
      message: 'Template deleted.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

// -------------------------------------------------------------
// Approvals
// -------------------------------------------------------------

export async function getProposalApprovals(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;
    const data = await listProposalApprovalsService(
      buildActorContext(req),
      status
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function getProposalApprovalById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await getProposalApprovalByIdService(
      buildActorContext(req),
      String(req.params.id)
    );
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function approveProposalRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = approveProposalSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Validation failed.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await decideProposalApprovalService(
      buildActorContext(req),
      String(req.params.id),
      'approved',
      { reviewerNotes: parsed.data.reviewerNotes }
    );
    return res.json({
      success: true,
      message: 'Proposal approved.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function rejectProposalRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = rejectProposalSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Rejection reason is required.',
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await decideProposalApprovalService(
      buildActorContext(req),
      String(req.params.id),
      'rejected',
      {
        rejectionReason: parsed.data.rejectionReason,
        reviewerNotes: parsed.data.reviewerNotes,
      }
    );
    return res.json({
      success: true,
      message: 'Proposal rejected.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

// -------------------------------------------------------------
// Settings
// -------------------------------------------------------------

export async function getProposalSettings(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await getProposalSettingsService(buildActorContext(req));
    return res.json({ success: true, data });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}

export async function updateProposalSettings(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateProposalSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'Invalid settings payload.',
        errors: parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
        errorCode: 'VALIDATION_FAILED',
      });
    }
    const data = await upsertProposalSettingsService(
      buildActorContext(req),
      parsed.data
    );
    return res.json({
      success: true,
      message: 'Proposal settings updated.',
      data,
    });
  } catch (err) {
    return handleProposalError(err, res, next);
  }
}
