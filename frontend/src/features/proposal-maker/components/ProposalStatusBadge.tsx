import React from 'react';
import { Badge } from '../../../components/ui';
import type {
  ApprovalDecisionStatus,
  ProposalStatus,
} from '../types/proposal.types';

const STATUS_CONFIG: Record<
  ProposalStatus,
  {
    label: string;
    tone: 'neutral' | 'orange' | 'graphite' | 'success' | 'warning' | 'danger' | 'info';
  }
> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending_approval: { label: 'Pending Approval', tone: 'warning' },
  approved: { label: 'Approved', tone: 'info' },
  sent: { label: 'Sent', tone: 'info' },
  viewed: { label: 'Viewed', tone: 'orange' },
  accepted: { label: 'Accepted', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  expired: { label: 'Expired', tone: 'graphite' },
  cancelled: { label: 'Cancelled', tone: 'graphite' },
};

export const ProposalStatusBadge: React.FC<{ status: ProposalStatus }> = ({
  status,
}) => {
  const cfg = STATUS_CONFIG[status] ?? { label: status, tone: 'neutral' };
  return (
    <Badge tone={cfg.tone} dot>
      {cfg.label}
    </Badge>
  );
};

export const ApprovalStatusBadge: React.FC<{ status: ApprovalDecisionStatus }> = ({
  status,
}) => {
  if (status === 'approved') {
    return (
      <Badge tone="success" dot>
        Approved
      </Badge>
    );
  }
  if (status === 'rejected') {
    return (
      <Badge tone="danger" dot>
        Rejected
      </Badge>
    );
  }
  if (status === 'cancelled') {
    return (
      <Badge tone="graphite" dot>
        Cancelled
      </Badge>
    );
  }
  return (
    <Badge tone="warning" dot>
      Pending Review
    </Badge>
  );
};
