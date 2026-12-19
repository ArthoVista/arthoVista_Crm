import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Copy,
  Edit3,
  Eye,
  FilePlus2,
  Files,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  Modal,
  inputBaseClass,
} from '../../../components/ui';
import { api } from '../../../services/api';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import { ProposalPreviewModal } from '../components/ProposalPreviewModal';
import {
  ProposalErrorBanner,
  ProposalSuccessBanner,
  ProposalTableSkeleton,
} from '../components/ProposalStateFeedback';
import { ProposalStatusBadge } from '../components/ProposalStatusBadge';
import type { ProposalRecord, ProposalStatus } from '../types/proposal.types';
import { formatInr, getProposalSalespersonName } from '../utils/proposalCalculations';

const PAGE_LIMIT = 10;

const STATUS_OPTIONS: Array<{ value: ProposalStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'sent', label: 'Sent' },
  { value: 'viewed', label: 'Viewed' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const AllProposalsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialStatus =
    (searchParams.get('status') as ProposalStatus | 'all' | null) || 'all';

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProposalStatus | 'all'>(initialStatus);
  const [salespersonId, setSalespersonId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [previewTarget, setPreviewTarget] = useState<ProposalRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProposalRecord | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: reps = [] } = useQuery({
    queryKey: ['proposal-salespeople'],
    queryFn: async () => {
      try {
        const res = await api.get('/assignment/config');
        return res.data?.data?.reps || [];
      } catch {
        return [];
      }
    },
    retry: false,
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [
      'proposals-list',
      search,
      status,
      salespersonId,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
      page,
    ],
    queryFn: () =>
      proposalMakerApi.listProposals({
        search,
        status,
        salespersonId,
        dateFrom,
        dateTo,
        sortBy,
        sortOrder,
        page,
        limit: PAGE_LIMIT,
      }),
    retry: 1,
  });

  const invalidateProposals = () => {
    void queryClient.invalidateQueries({ queryKey: ['proposals-list'] });
    void queryClient.invalidateQueries({ queryKey: ['proposal-overview'] });
    void queryClient.invalidateQueries({ queryKey: ['proposal-approvals'] });
  };

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.duplicateProposal(id),
    onSuccess: (cloned) => {
      setActionError(null);
      setSuccessMsg(`Duplicated as ${cloned.proposalNumber} (Draft).`);
      invalidateProposals();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Failed to duplicate proposal.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.deleteProposal(id),
    onSuccess: () => {
      setActionError(null);
      setSuccessMsg(`Deleted draft ${deleteTarget?.proposalNumber || ''}.`);
      setDeleteTarget(null);
      invalidateProposals();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Failed to delete draft.'));
      setDeleteTarget(null);
    },
  });

  const submitApprovalMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.submitForApproval(id, {}),
    onSuccess: (res) => {
      setActionError(null);
      setSuccessMsg(
        `Submitted ${res.proposal.proposalNumber} for internal approval.`
      );
      invalidateProposals();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Failed to submit proposal for approval.')
      );
    },
  });

  const markSentMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.transitionStatus(id, 'sent'),
    onSuccess: (updated) => {
      setActionError(null);
      setSuccessMsg(`Marked ${updated.proposalNumber} as Sent.`);
      invalidateProposals();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Failed to update proposal status.')
      );
    },
  });

  const reopenDraftMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.transitionStatus(id, 'draft'),
    onSuccess: (updated) => {
      setActionError(null);
      setSuccessMsg(`Reopened ${updated.proposalNumber} as Draft for revision.`);
      invalidateProposals();
      navigate(`/proposal-maker/create?edit=${updated.id}`);
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Failed to reopen rejected proposal.')
      );
    },
  });

  const proposals = data?.proposals || [];
  const pagination = data?.pagination || {
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    pages: 1,
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
    setSalespersonId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {successMsg && (
        <ProposalSuccessBanner
          message={successMsg}
          onDismiss={() => setSuccessMsg(null)}
        />
      )}
      {actionError && (
        <ProposalErrorBanner
          message={actionError}
          onRetry={() => setActionError(null)}
        />
      )}

      {/* Search & Filters */}
      <Card padding="md" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-[#98A2B3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search proposal #, title, or client..."
              className={`${inputBaseClass} pl-8`}
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ProposalStatus | 'all');
              setPage(1);
            }}
            aria-label="Filter by status"
            className={inputBaseClass}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={salespersonId}
            onChange={(e) => {
              setSalespersonId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by salesperson"
            className={inputBaseClass}
          >
            <option value="">All Salespeople</option>
            {(reps as any[]).map((rep) => {
              const u = rep.user || rep;
              const id = u.id || u._id;
              const baseLabel =
                `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
                u.name ||
                u.email ||
                'Team Member';
              const label = rep.role ? `${baseLabel} (${rep.role})` : baseLabel;
              return (
                <option key={id} value={id}>
                  {label}
                </option>
              );
            })}
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="From date"
              className={inputBaseClass}
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
              className={inputBaseClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#667085] dark:text-[#98A2B3]">
          <span>
            Showing{' '}
            <strong className="text-[#20252E] dark:text-[#F8F8F7]">
              {pagination.total}
            </strong>{' '}
            proposal{pagination.total === 1 ? '' : 's'}
          </span>
          {(search || status !== 'all' || salespersonId || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#EA580C] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </Card>

      {/* Proposals Table */}
      <Card padding="md" className="space-y-4">
        {isLoading ? (
          <ProposalTableSkeleton rows={6} />
        ) : error ? (
          <ProposalErrorBanner
            message={extractApiErrorMessage(error, 'Failed to load proposals.')}
            onRetry={() => void refetch()}
          />
        ) : proposals.length === 0 ? (
          <EmptyState
            icon={<Files className="h-5 w-5" />}
            title="No proposals found"
            description="Adjust your search or filters, or create a new commercial proposal."
            action={
              <div className="flex items-center gap-2">
                {(search || status !== 'all' || salespersonId || dateFrom || dateTo) && (
                  <Button variant="secondary" size="sm" onClick={clearFilters}>
                    Reset Filters
                  </Button>
                )}
                <Link
                  to="/proposal-maker/create"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>Create Proposal</span>
                </Link>
              </div>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
              <table className="w-full text-left text-xs text-[#667085] dark:text-[#98A2B3]">
                <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[11px] uppercase tracking-wider font-semibold border-b border-[#E5E5E3] dark:border-[#343B46]">
                  <tr>
                    <th className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('proposalNumber')}
                        className="inline-flex items-center gap-1 hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
                      >
                        <span>Proposal ID</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('title')}
                        className="inline-flex items-center gap-1 hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
                      >
                        <span>Proposal Title</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3.5">Client Name</th>
                    <th className="py-3 px-3.5">Related Lead</th>
                    <th className="py-3 px-3.5">Salesperson</th>
                    <th className="py-3 px-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('grandTotal')}
                        className="inline-flex items-center gap-1 hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
                      >
                        <span>Amount</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('proposalDate')}
                        className="inline-flex items-center gap-1 hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
                      >
                        <span>Created</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('validUntil')}
                        className="inline-flex items-center gap-1 hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
                      >
                        <span>Valid Until</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                  {proposals.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-mono font-semibold text-[#EA580C] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewTarget(p)}
                          className="hover:underline"
                        >
                          {p.proposalNumber}
                        </button>
                      </td>
                      <td className="py-3 px-3.5 max-w-[220px]">
                        <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                          {p.title}
                        </p>
                        <p className="text-[10px] text-[#667085] dark:text-[#98A2B3]">
                          v{p.currentVersion || 1} • {p.lineItems.length} service(s)
                        </p>
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7] whitespace-nowrap">
                          {p.clientName}
                        </p>
                        <p className="text-[11px]">{p.contactPerson || '—'}</p>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {p.lead ? `${p.lead.leadId} · ${p.lead.name}` : '—'}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {getProposalSalespersonName(p)}
                      </td>
                      <td className="py-3 px-3.5 text-right font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums whitespace-nowrap">
                        {formatInr(p.grandTotal)}
                      </td>
                      <td className="py-3 px-3.5 tabular-nums whitespace-nowrap">
                        {String(p.proposalDate).slice(0, 10)}
                      </td>
                      <td className="py-3 px-3.5 tabular-nums whitespace-nowrap">
                        {String(p.validUntil).slice(0, 10)}
                      </td>
                      <td className="py-3 px-3.5">
                        <ProposalStatusBadge status={p.status} />
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewTarget(p)}
                            title="View details & versions"
                            aria-label="View details"
                            className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#EA580C] hover:bg-[#FFF1E8]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {(p.status === 'draft' ||
                            p.status === 'sent' ||
                            p.status === 'viewed' ||
                            (p.status === 'rejected' && Boolean(p.sentAt))) && (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/proposal-maker/create?edit=${p.id}`)
                              }
                              title={
                                p.status === 'draft'
                                  ? 'Edit draft'
                                  : 'Create revised version'
                              }
                              aria-label="Edit proposal"
                              className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {p.status === 'rejected' && !p.sentAt && (
                            <button
                              type="button"
                              disabled={reopenDraftMutation.isPending}
                              onClick={() => reopenDraftMutation.mutate(p.id)}
                              title="Reopen rejected proposal as draft"
                              aria-label="Reopen draft"
                              className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#D97706] hover:bg-[#FFFBEB]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {p.status === 'draft' && (
                            <button
                              type="button"
                              disabled={submitApprovalMutation.isPending}
                              onClick={() => submitApprovalMutation.mutate(p.id)}
                              title="Submit for approval"
                              aria-label="Submit for approval"
                              className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#D97706] hover:bg-[#FFFBEB]"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {p.status === 'approved' && (
                            <button
                              type="button"
                              disabled={markSentMutation.isPending}
                              onClick={() => markSentMutation.mutate(p.id)}
                              title="Mark as Sent"
                              aria-label="Mark as Sent"
                              className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#2563EB] hover:bg-[#EFF6FF]"
                            >
                              <Send className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={duplicateMutation.isPending}
                            onClick={() => duplicateMutation.mutate(p.id)}
                            title="Duplicate proposal"
                            aria-label="Duplicate proposal"
                            className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {p.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              title="Delete draft"
                              aria-label="Delete draft"
                              className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#667085] dark:text-[#98A2B3]">
              <span>
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.pages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.pages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <ProposalPreviewModal
        proposal={previewTarget}
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        onEditDraft={(id) => navigate(`/proposal-maker/create?edit=${id}`)}
        persisted
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Draft Proposal?"
        subtitle={
          deleteTarget
            ? `${deleteTarget.proposalNumber} • ${deleteTarget.title}`
            : undefined
        }
        maxWidth="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              Delete Draft
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#667085] dark:text-[#98A2B3] leading-relaxed">
          This draft proposal will be soft-deleted from your organization&apos;s active list and logged to the audit trail.
        </p>
      </Modal>
    </div>
  );
};
