export type ProposalLifecycleStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export class ProposalWorkflowError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;

  constructor(message: string, statusCode = 400, errorCode = 'WORKFLOW_ERROR') {
    super(message);
    this.name = 'ProposalWorkflowError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

/**
 * Controlled Proposal Lifecycle State Machine:
 * - draft            -> pending_approval, cancelled
 * - pending_approval -> approved, rejected, cancelled
 * - approved         -> sent, cancelled
 * - sent             -> viewed, accepted, rejected, expired, cancelled
 * - viewed           -> accepted, rejected, expired, cancelled
 * - rejected         -> draft (explicit reopen for revision), cancelled
 * - accepted         -> [] (terminal)
 * - expired          -> [] (terminal)
 * - cancelled        -> [] (terminal)
 */
const ALLOWED_TRANSITIONS: Record<
  ProposalLifecycleStatus,
  readonly ProposalLifecycleStatus[]
> = {
  draft: ['pending_approval', 'cancelled'],
  pending_approval: ['approved', 'rejected', 'cancelled'],
  approved: ['sent', 'cancelled'],
  sent: ['viewed', 'accepted', 'rejected', 'expired', 'cancelled'],
  viewed: ['accepted', 'rejected', 'expired', 'cancelled'],
  rejected: ['draft', 'cancelled'],
  accepted: [],
  expired: [],
  cancelled: [],
};

const ORG_ADMIN_ROLES = new Set(['Admin', 'Super Admin', 'Manager']);
const TEAM_LEADER_ROLES = new Set(['Team Leader']);
const FINANCE_ROLES = new Set(['Finance']);
const OPERATION_ROLES = new Set(['Operation', 'Operations']);
const OPERATIONAL_READ_STATUSES = new Set([
  'approved',
  'sent',
  'viewed',
  'accepted',
  'expired',
]);

const REVIEWER_ROLES = new Set([
  'Admin',
  'Super Admin',
  'Manager',
  'Team Leader',
  'Finance',
]);

export function canTransitionProposalStatus(
  from: ProposalLifecycleStatus,
  to: ProposalLifecycleStatus
): boolean {
  const allowed = ALLOWED_TRANSITIONS[from];
  return Boolean(allowed && allowed.includes(to));
}

export function assertValidProposalTransition(
  from: ProposalLifecycleStatus,
  to: ProposalLifecycleStatus,
  rejectionReason?: string
): void {
  if (!canTransitionProposalStatus(from, to)) {
    throw new ProposalWorkflowError(
      `Invalid proposal status transition from "${from}" to "${to}".`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }
  if (to === 'rejected' && (!rejectionReason || !rejectionReason.trim())) {
    throw new ProposalWorkflowError(
      'Rejection reason is required when rejecting a proposal.',
      400,
      'REJECTION_REASON_REQUIRED'
    );
  }
}

export function isAuthorizedApprovalReviewer(roleName?: string | null): boolean {
  if (!roleName) return false;
  return REVIEWER_ROLES.has(roleName);
}

const ADMIN_BYPASS_EMAILS = [
  'shivamthakur12012@gmail.com',
  'shivam.arthaventures@gmail.com',
];

/**
 * Strict permission evaluator for Proposal Maker routes.
 * Unlike legacy `authorizeAny`, this NEVER bypasses RBAC for `Operation`,
 * `Operations`, or `Finance` roles when they lack explicit permissions.
 */
export function evaluateProposalPermissions(params: {
  roleName: string;
  permissionNames: string[];
  userEmail?: string;
  requiredPermissions: string[];
  mode: 'all' | 'any';
}): boolean {
  const cleanEmail = (params.userEmail || '').toLowerCase().trim();
  if (
    params.permissionNames.includes('platform:admin') ||
    ['Admin', 'Super Admin', 'Manager'].includes(params.roleName) ||
    ADMIN_BYPASS_EMAILS.includes(cleanEmail)
  ) {
    return true;
  }

  if (params.mode === 'any') {
    return params.requiredPermissions.some((perm) =>
      params.permissionNames.includes(perm)
    );
  }
  return params.requiredPermissions.every((perm) =>
    params.permissionNames.includes(perm)
  );
}

export function isPrivilegedProposalRole(roleName?: string | null): boolean {
  return Boolean(roleName && ORG_ADMIN_ROLES.has(roleName));
}

export function canAssignProposalsToOthers(roleName?: string | null): boolean {
  return Boolean(
    roleName && (ORG_ADMIN_ROLES.has(roleName) || TEAM_LEADER_ROLES.has(roleName))
  );
}

export function canDeleteProposalsByRole(roleName?: string | null): boolean {
  return Boolean(roleName && ORG_ADMIN_ROLES.has(roleName));
}

export type ProposalAccessAction = 'read' | 'mutate' | 'delete';

export function canAccessProposalRecord(params: {
  userId: string;
  userRole?: string | null;
  createdById: string;
  assignedSalespersonId?: string | null;
  status: string;
  creatorRoleName?: string | null;
  action: ProposalAccessAction;
}): boolean {
  const role = (params.userRole || '').trim();
  if (!role) return false;

  if (ORG_ADMIN_ROLES.has(role)) {
    return true;
  }

  const isOwner =
    params.createdById === params.userId ||
    params.assignedSalespersonId === params.userId;

  if (params.action === 'delete') {
    return false;
  }

  if (OPERATION_ROLES.has(role)) {
    if (params.action === 'read') {
      return isOwner || OPERATIONAL_READ_STATUSES.has(params.status);
    }
    return false;
  }

  if (FINANCE_ROLES.has(role)) {
    if (params.action === 'read') return true;
    return isOwner;
  }

  if (TEAM_LEADER_ROLES.has(role)) {
    if (params.action === 'read') return true;
    if (isOwner) return true;
    return !params.creatorRoleName || !ORG_ADMIN_ROLES.has(params.creatorRoleName);
  }

  // Sale Executive, Sales Executive, Employee, or custom standard role: own records only
  return isOwner;
}

export function assertProposalRecordAccess(params: {
  userId: string;
  userRole?: string | null;
  createdById: string;
  assignedSalespersonId?: string | null;
  status: string;
  creatorRoleName?: string | null;
  action: ProposalAccessAction;
}): void {
  if (!canAccessProposalRecord(params)) {
    const code =
      params.action === 'delete'
        ? 'PROPOSAL_DELETE_FORBIDDEN'
        : params.action === 'mutate'
          ? 'PROPOSAL_MUTATION_FORBIDDEN'
          : 'PROPOSAL_ACCESS_DENIED';
    const msg =
      params.action === 'delete'
        ? 'You do not have permission to delete proposals.'
        : params.action === 'mutate'
          ? 'You do not have permission to modify this proposal.'
          : 'You do not have permission to access this proposal.';
    throw new ProposalWorkflowError(msg, 403, code);
  }
}

export function assertApprovalDecisionAllowed(params: {
  approvalStatus: string;
  requestedById: string;
  reviewerId: string;
  reviewerRole?: string | null;
  isRejection?: boolean;
  rejectionReason?: string;
}): void {
  if (params.approvalStatus !== 'pending') {
    throw new ProposalWorkflowError(
      'This approval request has already been decided.',
      409,
      'APPROVAL_ALREADY_DECIDED'
    );
  }

  if (!isAuthorizedApprovalReviewer(params.reviewerRole)) {
    throw new ProposalWorkflowError(
      'You do not have permission to review proposal approvals.',
      403,
      'APPROVAL_FORBIDDEN'
    );
  }

  if (params.requestedById === params.reviewerId) {
    throw new ProposalWorkflowError(
      'Independent approval required: you cannot approve or reject your own proposal request.',
      403,
      'SELF_APPROVAL_FORBIDDEN'
    );
  }

  if (
    params.isRejection &&
    (!params.rejectionReason || params.rejectionReason.trim().length < 3)
  ) {
    throw new ProposalWorkflowError(
      'A rejection reason (minimum 3 characters) is required.',
      400,
      'REJECTION_REASON_REQUIRED'
    );
  }
}

export function isProposalDirectlyEditable(status: string): boolean {
  return status === 'draft';
}

export function requiresNewVersionOnEdit(
  status: string,
  sentAt?: Date | string | null
): boolean {
  return (
    status === 'sent' ||
    status === 'viewed' ||
    (status === 'rejected' && Boolean(sentAt))
  );
}

export function buildProposalSnapshotData(proposal: {
  id: string;
  proposalNumber: string;
  title: string;
  clientName: string;
  contactPerson?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  clientAddress?: string | null;
  leadId?: string | null;
  assignedSalespersonId?: string | null;
  proposalDate: Date | string;
  validUntil: Date | string;
  status: string;
  subtotal: unknown;
  totalDiscount: unknown;
  totalTax: unknown;
  grandTotal: unknown;
  currency: string;
  executiveSummary?: string | null;
  clientRequirements?: string | null;
  scopeOfWork?: string | null;
  deliverables?: string | null;
  timeline?: string | null;
  paymentTerms?: string | null;
  termsAndConditions?: string | null;
  sentAt?: Date | string | null;
  changeReason?: string | null;
  lineItems: Array<{
    id: string;
    serviceId?: string | null;
    name: string;
    category?: string | null;
    description?: string | null;
    quantity: unknown;
    unitPrice: unknown;
    discountType: string;
    discountValue: unknown;
    discountAmount: unknown;
    taxApplicable: boolean;
    taxRate: unknown;
    taxAmount: unknown;
    lineSubtotal: unknown;
    lineTotal: unknown;
    sortOrder: number;
  }>;
}) {
  return {
    proposalId: proposal.id,
    proposalNumber: proposal.proposalNumber,
    title: proposal.title,
    clientName: proposal.clientName,
    contactPerson: proposal.contactPerson ?? null,
    clientEmail: proposal.clientEmail ?? null,
    clientPhone: proposal.clientPhone ?? null,
    clientAddress: proposal.clientAddress ?? null,
    leadId: proposal.leadId ?? null,
    assignedSalespersonId: proposal.assignedSalespersonId ?? null,
    proposalDate:
      proposal.proposalDate instanceof Date
        ? proposal.proposalDate.toISOString()
        : proposal.proposalDate,
    validUntil:
      proposal.validUntil instanceof Date
        ? proposal.validUntil.toISOString()
        : proposal.validUntil,
    status: proposal.status,
    subtotal: Number(proposal.subtotal),
    totalDiscount: Number(proposal.totalDiscount),
    totalTax: Number(proposal.totalTax),
    grandTotal: Number(proposal.grandTotal),
    currency: proposal.currency,
    executiveSummary: proposal.executiveSummary ?? null,
    clientRequirements: proposal.clientRequirements ?? null,
    scopeOfWork: proposal.scopeOfWork ?? null,
    deliverables: proposal.deliverables ?? null,
    timeline: proposal.timeline ?? null,
    paymentTerms: proposal.paymentTerms ?? null,
    termsAndConditions: proposal.termsAndConditions ?? null,
    sentAt:
      proposal.sentAt instanceof Date
        ? proposal.sentAt.toISOString()
        : proposal.sentAt ?? null,
    ...(proposal.changeReason ? { changeReason: proposal.changeReason } : {}),
    lineItems: proposal.lineItems.map((item) => ({
      id: item.id,
      serviceId: item.serviceId ?? null,
      name: item.name,
      category: item.category ?? null,
      description: item.description ?? null,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      discountType: item.discountType,
      discountValue: Number(item.discountValue),
      discountAmount: Number(item.discountAmount),
      taxApplicable: item.taxApplicable,
      taxRate: Number(item.taxRate),
      taxAmount: Number(item.taxAmount),
      lineSubtotal: Number(item.lineSubtotal),
      lineTotal: Number(item.lineTotal),
      sortOrder: item.sortOrder,
    })),
  };
}
