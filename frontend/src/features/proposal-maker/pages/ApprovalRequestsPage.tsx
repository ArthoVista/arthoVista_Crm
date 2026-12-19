import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CheckSquare, Eye, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  textareaBaseClass,
} from '../../../components/ui';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import {
  ProposalErrorBanner,
  ProposalSuccessBanner,
  ProposalTableSkeleton,
} from '../components/ProposalStateFeedback';
import { ApprovalStatusBadge } from '../components/ProposalStatusBadge';
import type {
  ApprovalDecisionStatus,
  ApprovalRequestRecord,
} from '../types/proposal.types';
import { formatInr } from '../utils/proposalCalculations';

export const ApprovalRequestsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalDecisionStatus>(
    'all'
  );
  const [reviewTarget, setReviewTarget] = useState<ApprovalRequestRecord | null>(
    null
  );
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    data: approvals = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['proposal-approvals', statusFilter],
    queryFn: () => proposalMakerApi.listApprovals(statusFilter),
    retry: 1,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['proposal-approvals'] });
    void queryClient.invalidateQueries({ queryKey: ['proposals-list'] });
    void queryClient.invalidateQueries({ queryKey: ['proposal-overview'] });
  };

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      proposalMakerApi.approveRequest(id, reviewerNotes.trim() || undefined),
    onSuccess: () => {
      setModalError(null);
      setNotice(`Approved ${reviewTarget?.proposalNumber || 'proposal'}.`);
      setReviewTarget(null);
      invalidate();
    },
    onError: (err) => {
      setModalError(extractApiErrorMessage(err, 'Failed to approve proposal.'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) =>
      proposalMakerApi.rejectRequest(
        id,
        rejectionReason.trim(),
        reviewerNotes.trim() || undefined
      ),
    onSuccess: () => {
      setModalError(null);
      setNotice(`Rejected ${reviewTarget?.proposalNumber || 'proposal'}.`);
      setReviewTarget(null);
      invalidate();
    },
    onError: (err) => {
      setModalError(extractApiErrorMessage(err, 'Failed to reject proposal.'));
    },
  });

  const openReview = (req: ApprovalRequestRecord) => {
    setReviewTarget(req);
    setReviewerNotes(req.reviewerNotes || '');
    setRejectionReason(req.rejectionReason || '');
    setModalError(null);
  };

  const handleReject = () => {
    if (!reviewTarget) return;
    if (rejectionReason.trim().length < 3) {
      setModalError('Please enter a rejection reason (minimum 3 characters).');
      return;
    }
    rejectMutation.mutate(reviewTarget.id);
  };

  return (
    <div className="space-y-4">
      {notice && (
        <ProposalSuccessBanner
          message={notice}
          onDismiss={() => setNotice(null)}
        />
      )}

      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
            Internal Proposal Approval Requests
          </h3>
          <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
            Independent reviewer decisions are recorded with immutable approval history and audit logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] p-1 rounded-[8px]">
          {[
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'cancelled', label: 'Cancelled' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setStatusFilter(tab.id as 'all' | ApprovalDecisionStatus)
              }
              className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                  : 'text-[#667085] dark:text-[#98A2B3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      <Card padding="md">
        {isLoading ? (
          <ProposalTableSkeleton rows={5} />
        ) : error ? (
          <ProposalErrorBanner
            message={extractApiErrorMessage(error, 'Failed to load approval requests.')}
            onRetry={() => void refetch()}
          />
        ) : approvals.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title="No approval requests found"
            description="Proposals submitted for internal approval from All Proposals will appear here."
          />
        ) : (
          <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
            <table className="w-full text-left text-xs text-[#667085] dark:text-[#98A2B3]">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[11px] uppercase tracking-wider font-semibold border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  <th className="py-3 px-4">Proposal Name</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Salesperson</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Discount</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {approvals.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-mono text-[11px] font-semibold text-[#EA580C]">
                        {req.proposalNumber}
                      </p>
                      <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                        {req.proposalTitle}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#20252E] dark:text-[#F8F8F7]">
                      {req.clientName}
                    </td>
                    <td className="py-3 px-4">{req.salespersonName}</td>
                    <td className="py-3 px-4 text-right font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                      {formatInr(req.proposalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <Badge tone={req.discountPercent > 10 ? 'warning' : 'neutral'}>
                        {req.discountPercent}%
                      </Badge>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {String(req.requestedAt).slice(0, 10)}
                    </td>
                    <td className="py-3 px-4">
                      <ApprovalStatusBadge status={req.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="soft-orange"
                        size="sm"
                        icon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => openReview(req)}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget
            ? `Review Proposal Approval · ${reviewTarget.proposalNumber}`
            : 'Review Proposal'
        }
        subtitle={
          reviewTarget
            ? `${reviewTarget.proposalTitle} • ${reviewTarget.clientName}`
            : undefined
        }
        maxWidth="lg"
        footer={
          reviewTarget && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <ApprovalStatusBadge status={reviewTarget.status} />
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReviewTarget(null)}
                >
                  Close
                </Button>
                {reviewTarget.status === 'pending' && (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={rejectMutation.isPending}
                      icon={<XCircle className="h-3.5 w-3.5" />}
                      onClick={handleReject}
                    >
                      Reject
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={approveMutation.isPending}
                      icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => approveMutation.mutate(reviewTarget.id)}
                    >
                      Approve
                    </Button>
                  </>
                )}
              </div>
            </div>
          )
        }
      >
        {reviewTarget && (
          <div className="space-y-4 text-xs">
            {modalError && <ProposalErrorBanner message={modalError} />}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <p className="text-[10px] uppercase text-[#667085]">Amount</p>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {formatInr(reviewTarget.proposalAmount)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <p className="text-[10px] uppercase text-[#667085]">Discount</p>
                <p className="text-sm font-bold text-[#D97706] mt-0.5 tabular-nums">
                  {reviewTarget.discountPercent}%
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <p className="text-[10px] uppercase text-[#667085]">Salesperson</p>
                <p className="text-xs font-bold mt-1">{reviewTarget.salespersonName}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <p className="text-[10px] uppercase text-[#667085]">Submitted</p>
                <p className="text-xs font-bold mt-1 tabular-nums">
                  {String(reviewTarget.requestedAt).slice(0, 10)}
                </p>
              </div>
            </div>

            {reviewTarget.lineItems.length > 0 && (
              <div className="p-3.5 rounded-lg border border-[#E5E5E3] dark:border-[#343B46] space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                  Line Items ({reviewTarget.lineItems.length})
                </p>
                {reviewTarget.lineItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span>
                      {item.name} × {item.quantity}{' '}
                      {item.discountAmount > 0 && (
                        <span className="text-[#D97706]">
                          (-{formatInr(item.discountAmount)})
                        </span>
                      )}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatInr(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Field label="Reviewer Notes">
              <textarea
                rows={2}
                disabled={reviewTarget.status !== 'pending'}
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="Commercial review notes..."
                className={textareaBaseClass}
              />
            </Field>

            {reviewTarget.status === 'pending' ? (
              <Field
                label="Rejection Reason"
                hint="Required only if rejecting this proposal."
              >
                <textarea
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this proposal requires revision..."
                  className={textareaBaseClass}
                />
              </Field>
            ) : reviewTarget.rejectionReason ? (
              <div className="p-3 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                <strong>Rejection Reason:</strong> {reviewTarget.rejectionReason}
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
};
