import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  MessageSquarePlus,
  Phone,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import { ProposalAcceptanceForm } from '../components/ProposalAcceptanceForm';
import { ProposalRejectionForm } from '../components/ProposalRejectionForm';
import { ProposalRevisionRequestForm } from '../components/ProposalRevisionRequestForm';
import {
  loadDemoState,
  recordDemoClientDownloadOp,
  recordDemoClientViewOp,
  resolveDemoPublicProposal,
  saveDemoState,
  submitDemoAcceptanceOp,
  submitDemoRejectionOp,
  submitDemoRevisionRequestOp,
  type DemoWorkspaceState,
} from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';
import { downloadProposalPdf } from '../utils/proposalPdfGenerator';

export const PublicProposalPage: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const [state, setState] = useState<DemoWorkspaceState>(() => loadDemoState());
  const [activeAction, setActiveAction] = useState<'accept' | 'reject' | 'revise' | null>(
    null
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const viewedRef = useRef<string | null>(null);

  const resolved = resolveDemoPublicProposal(state, token);

  // Record simulated client view once per token load
  useEffect(() => {
    if (!token || viewedRef.current === token) return;
    if (resolved.status === 'valid') {
      viewedRef.current = token;
      const updated = recordDemoClientViewOp(loadDemoState(), token, 'Public Demo Viewer');
      saveDemoState(updated);
      setState(updated);
    }
  }, [token, resolved.status]);

  if (resolved.status !== 'valid' || !resolved.snapshot || !resolved.shareLink) {
    const isRevoked = resolved.status === 'revoked';
    const isExpired = resolved.status === 'expired';

    return (
      <div className="min-h-screen bg-[#F8F8F7] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E5E3] rounded-2xl p-8 text-center shadow-clean space-y-4">
          <img src="/logo.png" alt="ArthoVista" className="h-9 mx-auto object-contain" />
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-[#FEF2F2] text-[#DC2626]">
            {isRevoked ? (
              <ShieldOff className="h-6 w-6" />
            ) : (
              <AlertTriangle className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-lg font-bold text-[#20252E]">
            {isRevoked
              ? 'Proposal Link Revoked'
              : isExpired
                ? 'Proposal Link Expired'
                : 'Proposal Link Not Found'}
          </h1>
          <p className="text-xs text-[#667085] leading-relaxed">
            {isRevoked
              ? 'This demo share link has been revoked by the salesperson and can no longer be viewed.'
              : isExpired
                ? 'This proposal preview link has passed its expiry date. Please contact your ArthoVista advisor for a refreshed link.'
                : 'The proposal preview token is invalid or does not exist in this Demo Mode browser session.'}
          </p>
          <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
            Demo links are stored locally per browser in isolated Phase 3 demo storage.
          </p>
        </div>
      </div>
    );
  }

  const { snapshot, shareLink, proposalStatus, acceptance, rejection, revisionRequests = [] } =
    resolved;
  const isDecided = proposalStatus === 'accepted' || proposalStatus === 'rejected';

  const handleDownloadPdf = () => {
    downloadProposalPdf(snapshot, { isDemoMode: true });
    const updated = recordDemoClientDownloadOp(loadDemoState(), token);
    saveDemoState(updated);
    setState(updated);
    setFeedback(`Downloaded ${snapshot.proposalNumber}_v${snapshot.versionNumber}.pdf`);
  };

  const handleAccept = (payload: {
    clientName: string;
    designation: string;
    companyName: string;
    confirmed: boolean;
    note: string;
  }) => {
    try {
      const updated = submitDemoAcceptanceOp(loadDemoState(), token, payload);
      saveDemoState(updated);
      setState(updated);
      setActiveAction(null);
      setActionError(null);
      setFeedback('Simulated acceptance recorded! This is not a legally binding signature.');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to record acceptance.');
    }
  };

  const handleReject = (payload: {
    clientName: string;
    reason: string;
    comments: string;
  }) => {
    try {
      const updated = submitDemoRejectionOp(loadDemoState(), token, payload);
      saveDemoState(updated);
      setState(updated);
      setActiveAction(null);
      setActionError(null);
      setFeedback('Simulated rejection recorded in Demo Mode.');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to record rejection.');
    }
  };

  const handleRevise = (payload: {
    clientName: string;
    category: 'pricing' | 'scope' | 'timeline' | 'other';
    comments: string;
  }) => {
    try {
      const updated = submitDemoRevisionRequestOp(loadDemoState(), token, payload);
      saveDemoState(updated);
      setState(updated);
      setActiveAction(null);
      setActionError(null);
      setFeedback('Change request submitted to demo activity timeline.');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to submit change request.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F7] text-[#20252E]">
      {/* Demo Disclaimer Strip */}
      <div className="bg-[#FFFBEB] border-b border-[#FDE68A] px-4 py-2 text-center text-[11px] font-medium text-[#92400E]">
        <strong>DEMO MODE VIEWER:</strong> Simulated client proposal portal using isolated mock data. Actions recorded here are not legally binding transactions.
      </div>

      {/* Corporate Header */}
      <header className="bg-[#20252E] text-white border-b-4 border-[#EA580C]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="ArthoVista"
                className="h-8 w-auto bg-white rounded px-1.5 py-0.5 object-contain"
              />
              <span className="font-mono text-xs font-semibold text-[#FB923C]">
                {snapshot.proposalNumber} • v{snapshot.versionNumber}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold leading-snug">
              {snapshot.title}
            </h1>
            <p className="text-xs text-[#D0D5DD]">
              Prepared for <strong className="text-white">{snapshot.clientName}</strong> (Attn: {snapshot.contactPerson})
            </p>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <Badge
              tone={
                proposalStatus === 'accepted'
                  ? 'success'
                  : proposalStatus === 'rejected'
                    ? 'danger'
                    : 'orange'
              }
              dot
            >
              {(proposalStatus || snapshot.status).toUpperCase()}
            </Badge>
            <p className="text-2xl font-bold text-[#FB923C] tabular-nums">
              {formatInr(snapshot.grandTotal)}
            </p>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={handleDownloadPdf}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {feedback && (
          <div className="px-4 py-3 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
            {feedback}
          </div>
        )}
        {actionError && (
          <div className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#DC2626]">
            {actionError}
          </div>
        )}

        {/* Decision Banner */}
        {acceptance && (
          <div className="p-5 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#16A34A] flex-shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-[#166534]">
              <p className="text-sm font-bold">
                Proposal Accepted (Simulated Demo Confirmation)
              </p>
              <p>
                Signed by <strong>{acceptance.clientName}</strong> ({acceptance.designation}, {acceptance.companyName}) on{' '}
                {new Date(acceptance.acceptedAt).toLocaleString('en-IN')}.
              </p>
              {acceptance.note && <p>Note: {acceptance.note}</p>}
              <p className="text-[11px] font-medium">
                Note: This is a simulated acceptance in Demo Mode, not a legally binding digital signature.
              </p>
            </div>
          </div>
        )}

        {rejection && (
          <div className="p-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3">
            <XCircle className="h-6 w-6 text-[#DC2626] flex-shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-[#991B1B]">
              <p className="text-sm font-bold">Proposal Declined (Simulated Demo)</p>
              <p>
                Declined by <strong>{rejection.clientName}</strong> on{' '}
                {new Date(rejection.rejectedAt).toLocaleString('en-IN')} — Reason: <strong>{rejection.reason}</strong>.
              </p>
              {rejection.comments && <p>Comments: {rejection.comments}</p>}
            </div>
          </div>
        )}

        {/* Document Card */}
        <div className="bg-white border border-[#E5E5E3] rounded-2xl shadow-clean p-5 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-[#E5E5E3] text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-[#667085]">Prepared Date</p>
              <p className="font-semibold mt-0.5 inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#EA580C]" />
                {snapshot.proposalDate.slice(0, 10)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-[#667085]">Proposal Valid Until</p>
              <p className="font-semibold mt-0.5 tabular-nums">{snapshot.validUntil.slice(0, 10)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-[#667085]">Link Expiry (Demo)</p>
              <p className="font-semibold mt-0.5 tabular-nums">{shareLink.expiresAt.slice(0, 10)}</p>
            </div>
          </div>

          {[
            ['Executive Summary', snapshot.executiveSummary],
            ['Scope of Work', snapshot.scopeOfWork],
            ['Deliverables', snapshot.deliverables],
            ['Project Timeline', snapshot.timeline],
          ].map(([heading, content]) => (
            <section key={heading} className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#20252E] border-l-4 border-[#EA580C] pl-3">
                {heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#475467] whitespace-pre-line pl-4 leading-relaxed">
                {content}
              </p>
            </section>
          ))}

          {/* Services & Pricing */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#20252E] border-l-4 border-[#EA580C] pl-3">
              Services &amp; Pricing
            </h2>
            <div className="overflow-x-auto border border-[#E5E5E3] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#20252E] text-white text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5">Service</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Discount</th>
                    <th className="py-2.5 px-3 text-right">GST</th>
                    <th className="py-2.5 px-3.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E3]">
                  {snapshot.lineItems.map((it) => (
                    <tr key={it.id}>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-[#20252E]">{it.name}</p>
                        <p className="text-[11px] text-[#667085]">{it.description}</p>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">{it.quantity}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{formatInr(it.unitPrice)}</td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {it.discountAmount > 0 ? formatInr(it.discountAmount) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {it.taxApplicable ? `${it.taxRate}%` : 'Exempt'}
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold tabular-nums">
                        {formatInr(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* GST Breakdown */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 pt-2">
            <div className="text-xs text-[#475467] space-y-2 max-w-md">
              <h3 className="font-bold text-[#20252E]">Payment Terms</h3>
              <p>{snapshot.paymentTerms}</p>
              <h3 className="font-bold text-[#20252E] pt-2">Terms &amp; Conditions</h3>
              <p className="whitespace-pre-line text-[11px] leading-relaxed">
                {snapshot.termsAndConditions}
              </p>
            </div>
            <div className="w-full sm:w-72 bg-[#F8F8F7] border border-[#E5E5E3] rounded-xl p-4 space-y-2 text-xs self-start">
              <h3 className="font-bold text-[#20252E] pb-1 border-b border-[#E5E5E3]">
                GST Breakdown
              </h3>
              <div className="flex justify-between">
                <span className="text-[#667085]">Gross Subtotal</span>
                <span className="font-medium tabular-nums">{formatInr(snapshot.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Total Discount</span>
                <span className="font-medium text-[#16A34A] tabular-nums">
                  - {formatInr(snapshot.totalDiscount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Taxable Amount</span>
                <span className="font-medium tabular-nums">{formatInr(snapshot.taxableAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Total GST</span>
                <span className="font-medium tabular-nums">{formatInr(snapshot.totalTax)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EA580C]/40 text-base font-bold text-[#EA580C]">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatInr(snapshot.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Client Actions Bar */}
          {!isDecided && (
            <div className="pt-5 border-t border-[#E5E5E3] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#667085]">
                Ready to proceed or need an adjustment? Respond below (Demo Mode).
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<MessageSquarePlus className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setActionError(null);
                    setActiveAction('revise');
                  }}
                >
                  Request Changes
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<XCircle className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setActionError(null);
                    setActiveAction('reject');
                  }}
                >
                  Reject Proposal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  className="!bg-[#16A34A] hover:!bg-[#15803D]"
                  onClick={() => {
                    setActionError(null);
                    setActiveAction('accept');
                  }}
                >
                  Accept Proposal
                </Button>
              </div>
            </div>
          )}

          {revisionRequests.length > 0 && (
            <div className="pt-4 border-t border-[#E5E5E3] space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#667085]">
                Submitted Change Requests ({revisionRequests.length})
              </h3>
              {revisionRequests.map((rr) => (
                <div
                  key={rr.id}
                  className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]"
                >
                  <strong>[{rr.category.toUpperCase()}]</strong> {rr.comments} —{' '}
                  <span className="opacity-80">
                    {rr.clientName} • {new Date(rr.requestedAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Public Footer */}
      <footer className="bg-white border-t border-[#E5E5E3] mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#667085]">
          <div>
            <p className="font-bold text-[#20252E]">ArthoVista Advisory Pvt. Ltd.</p>
            <p className="mt-1">Sector 62, Noida, Uttar Pradesh 201309</p>
            <p>proposals@arthovista.com</p>
          </div>
          <div>
            <p className="font-bold text-[#20252E]">Your Advisor</p>
            <p className="mt-1">{snapshot.preparedBy}</p>
            <p className="inline-flex items-center gap-1">
              <Mail className="h-3 w-3" /> {snapshot.preparedByEmail}
            </p>
            <br />
            <p className="inline-flex items-center gap-1">
              <Phone className="h-3 w-3" /> {snapshot.preparedByPhone}
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#20252E]">Validity &amp; Disclaimer</p>
            <p>Valid until {snapshot.validUntil.slice(0, 10)}.</p>
            <p className="text-[11px]">
              Demo preview only. No internal organization IDs or credentials are exposed on this page.
            </p>
          </div>
        </div>
      </footer>

      {/* Action Modals */}
      <Modal
        isOpen={activeAction === 'accept'}
        onClose={() => setActiveAction(null)}
        title="Accept Proposal (Simulated Demo)"
        maxWidth="lg"
      >
        <ProposalAcceptanceForm
          defaultClientName={snapshot.contactPerson}
          defaultCompanyName={snapshot.clientName}
          onConfirm={handleAccept}
          onCancel={() => setActiveAction(null)}
        />
      </Modal>

      <Modal
        isOpen={activeAction === 'reject'}
        onClose={() => setActiveAction(null)}
        title="Reject Proposal (Demo)"
        maxWidth="md"
      >
        <ProposalRejectionForm
          defaultClientName={snapshot.contactPerson}
          onSubmit={handleReject}
          onCancel={() => setActiveAction(null)}
        />
      </Modal>

      <Modal
        isOpen={activeAction === 'revise'}
        onClose={() => setActiveAction(null)}
        title="Request Changes (Demo)"
        maxWidth="md"
      >
        <ProposalRevisionRequestForm
          defaultClientName={snapshot.contactPerson}
          onSubmit={handleRevise}
          onCancel={() => setActiveAction(null)}
        />
      </Modal>
    </div>
  );
};
