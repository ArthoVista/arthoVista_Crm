import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  Edit3,
  History,
  Mail,
  Phone,
  Printer,
  User,
} from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import { proposalMakerApi } from '../api/proposalMakerApi';
import type { ProposalRecord } from '../types/proposal.types';
import { formatInr, getProposalSalespersonName } from '../utils/proposalCalculations';
import { ProposalStatusBadge } from './ProposalStatusBadge';

interface ProposalPreviewModalProps {
  proposal: ProposalRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onEditDraft?: (proposalId: string) => void;
  persisted?: boolean;
}

export const ProposalPreviewModal: React.FC<ProposalPreviewModalProps> = ({
  proposal,
  isOpen,
  onClose,
  onEditDraft,
  persisted = true,
}) => {
  const [tab, setTab] = useState<'document' | 'versions'>('document');

  const { data: settings } = useQuery({
    queryKey: ['proposal-settings'],
    queryFn: () => proposalMakerApi.getSettings(),
    enabled: isOpen,
    retry: false,
  });

  const { data: versions = [], isLoading: loadingVersions } = useQuery({
    queryKey: ['proposal-versions', proposal?.id],
    queryFn: () => proposalMakerApi.listVersions(proposal!.id),
    enabled: isOpen && persisted && Boolean(proposal?.id) && tab === 'versions',
    retry: false,
  });

  if (!proposal) return null;

  const companyName = settings?.companyName || 'ArthoVista Advisory Pvt. Ltd.';
  const companyLogo = settings?.companyLogo || '/logo.png';
  const salespersonName = getProposalSalespersonName(proposal);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setTab('document');
        onClose();
      }}
      title={`Proposal Preview · ${proposal.proposalNumber}`}
      subtitle={`${proposal.clientName} • ${proposal.title} (v${proposal.currentVersion || 1})`}
      maxWidth="2xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {persisted && (
              <div className="inline-flex p-0.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <button
                  type="button"
                  onClick={() => setTab('document')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    tab === 'document'
                      ? 'bg-white dark:bg-[#20252E] text-[#EA580C]'
                      : 'text-[#667085]'
                  }`}
                >
                  Document
                </button>
                <button
                  type="button"
                  onClick={() => setTab('versions')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                    tab === 'versions'
                      ? 'bg-white dark:bg-[#20252E] text-[#EA580C]'
                      : 'text-[#667085]'
                  }`}
                >
                  <History className="h-3 w-3" />
                  <span>Version History</span>
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {proposal.status === 'draft' && onEditDraft && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => {
                  onClose();
                  onEditDraft(proposal.id);
                }}
              >
                Edit Draft
              </Button>
            )}
            <Button
              variant="graphite"
              size="sm"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print / Save PDF
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {tab === 'versions' ? (
        <div className="space-y-3 text-xs">
          {loadingVersions ? (
            <p className="text-center py-8 text-[#667085]">Loading version history...</p>
          ) : versions.length === 0 ? (
            <div className="text-center py-8 text-[#667085]">
              No historical snapshots recorded yet. Version snapshots are captured automatically when proposals are sent or revised post-sending.
            </div>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-xl border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7]/60 dark:bg-[#171B22]/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="orange">Version {v.versionNumber}</Badge>
                    <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                      {v.snapshotData?.title || proposal.title}
                    </span>
                  </div>
                  <span className="font-bold text-[#EA580C] tabular-nums">
                    {formatInr(Number(v.snapshotData?.grandTotal || 0))}
                  </span>
                </div>
                <p className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                  Captured {new Date(v.createdAt).toLocaleString('en-IN')}
                  {v.createdBy
                    ? ` by ${v.createdBy.firstName} ${v.createdBy.lastName}`
                    : ''}
                  {v.changeReason ? ` • ${v.changeReason}` : ''}
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-5 text-xs text-[#20252E] dark:text-[#F8F8F7]">
          {/* Branded Document Header */}
          <div className="rounded-xl border border-[#E5E5E3] dark:border-[#343B46] overflow-hidden">
            <div className="bg-[#20252E] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 p-1.5 flex items-center justify-center flex-shrink-0">
                  <img
                    src={companyLogo}
                    alt={companyName}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold tracking-tight truncate">
                    {companyName}
                  </h3>
                  {settings?.gstin && (
                    <p className="text-[11px] text-[#CBD5E1] truncate">
                      GSTIN: {settings.gstin}
                    </p>
                  )}
                </div>
              </div>
              <div className="sm:text-right flex-shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#FB923C]">
                  Commercial Proposal · v{proposal.currentVersion || 1}
                </p>
                <p className="text-sm font-mono font-bold mt-0.5">
                  {proposal.proposalNumber}
                </p>
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-[#171B22] grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#E5E5E3] dark:border-[#343B46]">
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                  Prepared For
                </p>
                <p className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#EA580C]" />
                  {proposal.clientName}
                </p>
                {proposal.contactPerson && (
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3] flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    {proposal.contactPerson}
                  </p>
                )}
                {proposal.clientEmail && (
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3] flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" />
                    {proposal.clientEmail}
                  </p>
                )}
                {proposal.clientPhone && (
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3] flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    {proposal.clientPhone}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:text-right">
                <div className="flex sm:justify-end">
                  <ProposalStatusBadge status={proposal.status} />
                </div>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3] flex items-center sm:justify-end gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Date:{' '}
                  <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    {String(proposal.proposalDate).slice(0, 10)}
                  </span>
                </p>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                  Valid Until:{' '}
                  <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    {String(proposal.validUntil).slice(0, 10)}
                  </span>
                </p>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                  Salesperson:{' '}
                  <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    {salespersonName}
                  </span>
                </p>
                {proposal.lead && (
                  <p className="text-[11px] text-[#EA580C] dark:text-[#FB923C] font-medium">
                    Lead: {proposal.lead.leadId} · {proposal.lead.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7]">
              {proposal.title}
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                  Executive Summary
                </p>
                <p className="text-xs whitespace-pre-wrap leading-relaxed">
                  {proposal.executiveSummary || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                  Client Requirements
                </p>
                <p className="text-xs whitespace-pre-wrap leading-relaxed">
                  {proposal.clientRequirements || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                  Scope of Work
                </p>
                <p className="text-xs whitespace-pre-wrap leading-relaxed">
                  {proposal.scopeOfWork || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                  Deliverables &amp; Timeline
                </p>
                <p className="text-xs whitespace-pre-wrap leading-relaxed">
                  {proposal.deliverables || '—'}
                </p>
                {proposal.timeline && (
                  <p className="text-[11px] font-semibold text-[#667085] dark:text-[#98A2B3] pt-1">
                    Timeline: {proposal.timeline}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="border border-[#E5E5E3] dark:border-[#343B46] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[10px] uppercase tracking-wider text-[#667085] dark:text-[#98A2B3] border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  <th className="py-2.5 px-3">Service</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Discount</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {proposal.lineItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                        {item.name}
                      </p>
                      {item.description && (
                        <p className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatInr(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {item.discountAmount > 0
                        ? item.discountType === 'fixed'
                          ? formatInr(item.discountAmount)
                          : `${item.discountValue}% (${formatInr(item.discountAmount)})`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {item.taxApplicable
                        ? `${item.taxRate}% (${formatInr(item.taxAmount)})`
                        : 'Exempt'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                      {formatInr(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="bg-[#F8F8F7] dark:bg-[#171B22] border-t border-[#E5E5E3] dark:border-[#343B46] p-4 flex flex-col items-end space-y-1">
              <div className="w-full sm:w-64 flex justify-between text-xs text-[#667085] dark:text-[#98A2B3]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">
                  {formatInr(proposal.subtotal)}
                </span>
              </div>
              <div className="w-full sm:w-64 flex justify-between text-xs text-[#667085] dark:text-[#98A2B3]">
                <span>Total Discount</span>
                <span className="tabular-nums font-medium">
                  -{formatInr(proposal.totalDiscount)}
                </span>
              </div>
              <div className="w-full sm:w-64 flex justify-between text-xs text-[#667085] dark:text-[#98A2B3]">
                <span>Total GST</span>
                <span className="tabular-nums font-medium">
                  {formatInr(proposal.totalTax)}
                </span>
              </div>
              <div className="w-full sm:w-64 flex justify-between text-sm font-bold text-[#EA580C] pt-1.5 border-t border-[#E5E5E3] dark:border-[#343B46]">
                <span>Grand Total</span>
                <span className="tabular-nums">
                  {formatInr(proposal.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                Payment Terms
              </p>
              <p className="text-xs whitespace-pre-wrap leading-relaxed">
                {proposal.paymentTerms || '—'}
              </p>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E5E5E3] dark:border-[#343B46] space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                Terms &amp; Conditions
              </p>
              <p className="text-xs whitespace-pre-wrap leading-relaxed">
                {proposal.termsAndConditions || '—'}
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
