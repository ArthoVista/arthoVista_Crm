import React, { useState } from 'react';
import { Download, GitCompare, Handshake, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  Modal,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import { ProposalComparisonView } from '../components/ProposalComparisonView';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import { createRevisionFromNegotiationOp } from '../demo/proposalNegotiationService';
import {
  loadPhase4State,
  savePhase4State,
  type Phase4DemoState,
} from '../demo/proposalPhase4DemoStore';
import { formatInr } from '../utils/proposalCalculations';
import { downloadProposalPdf } from '../utils/proposalPdfGenerator';

export const ProposalNegotiationsPage: React.FC = () => {
  const [state, setState] = useState<Phase4DemoState>(() => loadPhase4State());
  const [selectedProposalId, setSelectedProposalId] = useState<string>(
    () => state.negotiations[0]?.proposalId || state.proposals[0]?.id || ''
  );
  const [reviseOpen, setReviseOpen] = useState(false);
  const [discountPct, setDiscountPct] = useState(10);
  const [reason, setReason] = useState('');
  const [timeline, setTimeline] = useState('');
  const [scopeNote, setScopeNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(true);

  const proposal =
    state.proposals.find((p) => p.id === selectedProposalId) || state.proposals[0];
  const negotiation = state.negotiations.find((n) => n.proposalId === proposal?.id);

  const handleCreateRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal) return;
    try {
      const { state: next, newVersion } = createRevisionFromNegotiationOp(state, {
        proposalId: proposal.id,
        actor: proposal.salespersonName,
        reason,
        discountPercent: discountPct,
        timeline,
        scopeNote,
      });
      savePhase4State(next);
      setState(next);
      setReviseOpen(false);
      setReason('');
      setScopeNote('');
      setNotice(`Created immutable version v${newVersion.versionNumber} (${formatInr(newVersion.grandTotal)}).`);
      setTimeout(() => setNotice(null), 4000);
    } catch (err: any) {
      setNotice(err?.message || 'Unable to create revision.');
    }
  };

  if (!proposal) return null;

  const versions = [...proposal.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  const latestVer = versions[0];
  const prevVer = versions[1];

  return (
    <div className="space-y-4">
      <ProposalDemoModeBanner
        compact
        label="Negotiation & immutable version revision workspace using isolated Phase 4 mock data."
      />

      {notice && (
        <div className="px-4 py-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
          {notice}
        </div>
      )}

      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Handshake className="h-5 w-5 text-[#EA580C]" />
          <div>
            <h3 className="text-sm font-bold text-[#20252E]">
              Negotiation &amp; Revision Workspace
            </h3>
            <p className="text-xs text-[#667085]">
              Create new immutable versions while preserving every historical snapshot &amp; PDF.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={proposal.id}
            onChange={(e) => setSelectedProposalId(e.target.value)}
            className={`${inputBaseClass} !w-auto`}
          >
            {state.proposals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.proposalNumber} — {p.companyName}
              </option>
            ))}
          </select>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setReviseOpen(true)}
          >
            Create Revision (v{proposal.currentVersion + 1})
          </Button>
        </div>
      </Card>

      {/* Negotiation Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="md">
          <p className="text-[11px] text-[#667085]">Original Amount</p>
          <p className="text-lg font-bold text-[#20252E] mt-1 tabular-nums">
            {formatInr(
              negotiation?.originalAmount ??
                proposal.versions[0]?.grandTotal ??
                latestVer.grandTotal
            )}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[11px] text-[#667085]">Client Requested</p>
          <p className="text-lg font-bold text-[#D97706] mt-1 tabular-nums">
            {formatInr(negotiation?.clientRequestedAmount ?? latestVer.grandTotal)}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[11px] text-[#667085]">Proposed Discount</p>
          <p className="text-lg font-bold text-[#2563EB] mt-1 tabular-nums">
            {negotiation?.proposedDiscountPercent ?? 0}%
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[11px] text-[#667085]">Current Version Total</p>
          <p className="text-lg font-bold text-[#EA580C] mt-1 tabular-nums">
            {formatInr(latestVer.grandTotal)}
          </p>
        </Card>
      </div>

      {/* Immutable Version PDFs + Diff */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#20252E]">
            Version Snapshots ({versions.length})
          </h4>
          {prevVer && (
            <Button
              variant="secondary"
              size="sm"
              icon={<GitCompare className="h-3.5 w-3.5" />}
              onClick={() => setShowDiff((s) => !s)}
            >
              {showDiff ? 'Hide Diff' : `Compare v${prevVer.versionNumber} vs v${latestVer.versionNumber}`}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {versions.map((ver) => (
            <div
              key={ver.versionNumber}
              className="p-3 rounded-xl border border-[#E5E5E3] bg-[#F8F8F7] flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#EA580C]">
                    v{ver.versionNumber}
                  </span>
                  <span className="font-bold text-[#20252E] tabular-nums">
                    {formatInr(ver.grandTotal)}
                  </span>
                  <Badge tone="neutral">{ver.status.toUpperCase()}</Badge>
                </div>
                <p className="text-[11px] text-[#475467] mt-0.5">{ver.changeReason}</p>
                <p className="text-[10px] text-[#667085]">
                  {ver.createdBy} • {ver.createdAt.slice(0, 10)}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => downloadProposalPdf(ver, { isDemoMode: true })}
              >
                PDF
              </Button>
            </div>
          ))}
        </div>

        {prevVer && showDiff && (
          <ProposalComparisonView left={prevVer} right={latestVer} />
        )}
      </Card>

      {/* Negotiation Chronological History */}
      {negotiation && (
        <Card padding="md" className="space-y-3">
          <h4 className="text-sm font-bold text-[#20252E]">Negotiation History</h4>
          <div className="space-y-2">
            {negotiation.history.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-lg border border-[#E5E5E3] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#20252E]">
                    {h.type.replace(/_/g, ' ').toUpperCase()}
                  </span>
                  <p className="text-[#475467] mt-0.5">{h.note}</p>
                  <p className="text-[10px] text-[#667085]">Actor: {h.actor}</p>
                </div>
                <div className="text-right">
                  {h.amountSnapshot !== undefined && (
                    <p className="font-bold text-[#EA580C] tabular-nums">
                      {formatInr(h.amountSnapshot)}
                    </p>
                  )}
                  <p className="text-[10px] text-[#667085] tabular-nums">
                    {new Date(h.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        isOpen={reviseOpen}
        onClose={() => setReviseOpen(false)}
        title={`Create New Immutable Revision · v${proposal.currentVersion + 1}`}
        maxWidth="md"
      >
        <form onSubmit={handleCreateRevision} className="space-y-3">
          <Field label="Uniform Discount (%)">
            <input
              type="number"
              min={0}
              max={100}
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value))}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Updated Timeline (Optional)">
            <input
              type="text"
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              placeholder={latestVer.timeline}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Additional Scope Note (Optional)">
            <textarea
              rows={2}
              value={scopeNote}
              onChange={(e) => setScopeNote(e.target.value)}
              placeholder="e.g., Added priority lender follow-up..."
              className={textareaBaseClass}
            />
          </Field>
          <Field label="Revision Reason" required>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Required: explain why this new version is being created..."
              className={textareaBaseClass}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" type="button" onClick={() => setReviseOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Create Version v{proposal.currentVersion + 1}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
