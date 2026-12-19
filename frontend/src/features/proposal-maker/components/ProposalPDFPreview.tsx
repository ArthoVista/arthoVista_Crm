import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import type { DemoProposalSnapshot } from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';
import {
  downloadProposalPdf,
  generateProposalPdfBytes,
} from '../utils/proposalPdfGenerator';

interface ProposalPDFPreviewProps {
  snapshot: DemoProposalSnapshot | null;
  isOpen: boolean;
  onClose: () => void;
  isDemoMode?: boolean;
  onPdfAction?: (action: 'generated' | 'downloaded', fileName: string) => void;
}

export const ProposalPDFPreview: React.FC<ProposalPDFPreviewProps> = ({
  snapshot,
  isOpen,
  onClose,
  isDemoMode = true,
  onPdfAction,
}) => {
  const [viewMode, setViewMode] = useState<'styled' | 'binary'>('styled');
  const [regenCounter, setRegenCounter] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const pdfMeta = useMemo(() => {
    if (!snapshot || !isOpen) return null;
    const res = generateProposalPdfBytes(snapshot, { isDemoMode });
    return { ...res, key: regenCounter };
  }, [snapshot, isOpen, isDemoMode, regenCounter]);

  const pdfBlobUrl = useMemo(() => {
    if (!pdfMeta || viewMode !== 'binary') return null;
    const copy = new Uint8Array(pdfMeta.bytes.length);
    copy.set(pdfMeta.bytes);
    return URL.createObjectURL(new Blob([copy], { type: 'application/pdf' }));
  }, [pdfMeta, viewMode]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  if (!snapshot) return null;

  const handleDownload = () => {
    const res = downloadProposalPdf(snapshot, { isDemoMode });
    setToast(`Downloaded ${res.fileName} (${res.pageCount} pages).`);
    onPdfAction?.('downloaded', res.fileName);
    setTimeout(() => setToast(null), 3500);
  };

  const handleRegenerate = () => {
    setRegenCounter((c) => c + 1);
    const fname = `${snapshot.proposalNumber}_v${snapshot.versionNumber}.pdf`;
    setToast(`Regenerated PDF snapshot for v${snapshot.versionNumber}.`);
    onPdfAction?.('generated', fname);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`PDF Preview · ${snapshot.proposalNumber} (v${snapshot.versionNumber})`}
      subtitle={`Generated from frozen v${snapshot.versionNumber} snapshot • ${pdfMeta?.pageCount || 2} pages (A4)`}
      maxWidth="2xl"
      footer={
        <div className="flex flex-wrap w-full items-center justify-between gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
            <button
              type="button"
              onClick={() => setViewMode('styled')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                viewMode === 'styled'
                  ? 'bg-white dark:bg-[#20252E] text-[#EA580C]'
                  : 'text-[#667085]'
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>Formatted Cover &amp; Pages</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('binary')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 ${
                viewMode === 'binary'
                  ? 'bg-white dark:bg-[#20252E] text-[#EA580C]'
                  : 'text-[#667085]'
              }`}
            >
              <FileText className="h-3 w-3" />
              <span>Actual PDF File</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={handleRegenerate}
            >
              Regenerate PDF
            </Button>
            <Button
              variant="graphite"
              size="sm"
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => window.print()}
            >
              Print
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={handleDownload}
            >
              Download PDF
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {toast && (
          <div className="px-3 py-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
            {toast}
          </div>
        )}

        {viewMode === 'binary' && pdfBlobUrl ? (
          <div className="w-full h-[65vh] rounded-xl overflow-hidden border border-[#E5E5E3] bg-[#F8F8F7]">
            <iframe
              title={`PDF Preview ${snapshot.proposalNumber}`}
              src={pdfBlobUrl}
              className="w-full h-full"
            />
          </div>
        ) : (
          <div className="space-y-5 print:space-y-3">
            {/* COVER PAGE PREVIEW */}
            <div className="rounded-xl overflow-hidden border border-[#E5E5E3] shadow-clean bg-white text-[#20252E]">
              <div className="bg-[#20252E] text-white p-6 relative border-b-4 border-[#EA580C]">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/logo.png"
                        alt="ArthoVista"
                        className="h-8 w-auto bg-white/95 rounded px-1.5 py-0.5 object-contain"
                      />
                      <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#FB923C]">
                        Commercial Proposal
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold leading-snug max-w-xl">
                      {snapshot.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#D0D5DD]">
                      <span className="font-mono font-semibold text-[#FB923C]">
                        {snapshot.proposalNumber}
                      </span>
                      <span>•</span>
                      <span>Snapshot v{snapshot.versionNumber}</span>
                      <span>•</span>
                      <Badge tone="orange">{snapshot.status.toUpperCase()}</Badge>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {isDemoMode && (
                  <div className="px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-medium text-[#92400E]">
                    Demo Mode Snapshot — Generated strictly from frozen version v{snapshot.versionNumber}. Editing a live draft will not alter this PDF.
                  </div>
                )}

                <div className="rounded-xl bg-[#F8F8F7] border border-[#E5E5E3] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#667085]">
                      Prepared For
                    </p>
                    <p className="font-bold text-[#20252E] mt-0.5">
                      {snapshot.clientName}
                    </p>
                    <p className="text-[11px] text-[#667085]">
                      {snapshot.contactPerson}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#667085]">
                      Prepared By
                    </p>
                    <p className="font-bold text-[#20252E] mt-0.5">
                      {snapshot.preparedBy}
                    </p>
                    <p className="text-[11px] text-[#667085] truncate">
                      {snapshot.preparedByEmail}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#667085]">
                      Proposal / Valid Until
                    </p>
                    <p className="font-semibold text-[#20252E] mt-0.5 tabular-nums">
                      {snapshot.proposalDate.slice(0, 10)} → {snapshot.validUntil.slice(0, 10)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#EA580C]">
                      Total Investment
                    </p>
                    <p className="text-lg font-bold text-[#EA580C] mt-0.5 tabular-nums">
                      {formatInr(snapshot.grandTotal)}
                    </p>
                  </div>
                </div>

                {/* Structured Content Sections */}
                <div className="grid grid-cols-1 gap-4 text-xs">
                  {[
                    ['01', 'Executive Summary', snapshot.executiveSummary],
                    ['02', 'Understanding of Client Requirements', snapshot.clientRequirements],
                    ['03', 'Proposed Solution', snapshot.proposedSolution],
                    ['04', 'Scope of Work', snapshot.scopeOfWork],
                    ['05', 'Deliverables', snapshot.deliverables],
                    ['06', 'Project Timeline', snapshot.timeline],
                  ].map(([num, heading, body]) => (
                    <div key={num} className="space-y-1">
                      <h4 className="font-bold text-[#20252E] border-l-3 border-[#EA580C] pl-2.5 uppercase tracking-wide text-[11px]">
                        {num}. {heading}
                      </h4>
                      <p className="text-[#475467] whitespace-pre-line pl-3 leading-relaxed">
                        {body}
                      </p>
                    </div>
                  ))}
                </div>

                {/* 07. Services & Pricing Table */}
                <div className="space-y-2">
                  <h4 className="font-bold text-[#20252E] border-l-3 border-[#EA580C] pl-2.5 uppercase tracking-wide text-[11px]">
                    07. Services &amp; Pricing
                  </h4>
                  <div className="overflow-x-auto border border-[#E5E5E3] rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#20252E] text-white text-[10px] uppercase">
                        <tr>
                          <th className="py-2 px-3">Service</th>
                          <th className="py-2 px-2 text-right">Qty</th>
                          <th className="py-2 px-2 text-right">Unit Price</th>
                          <th className="py-2 px-2 text-right">Discount</th>
                          <th className="py-2 px-2 text-right">GST</th>
                          <th className="py-2 px-3 text-right">Line Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E3]">
                        {snapshot.lineItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3">
                              <p className="font-semibold text-[#20252E]">{item.name}</p>
                              <p className="text-[10px] text-[#667085]">{item.description}</p>
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">{item.quantity}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{formatInr(item.unitPrice)}</td>
                            <td className="py-2 px-2 text-right tabular-nums">
                              {item.discountAmount > 0 ? formatInr(item.discountAmount) : '—'}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">
                              {item.taxApplicable ? `${item.taxRate}%` : 'Exempt'}
                            </td>
                            <td className="py-2 px-3 text-right font-bold tabular-nums">
                              {formatInr(item.lineTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 08. GST Breakdown */}
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="text-[11px] text-[#667085] space-y-1 max-w-sm">
                    <p className="font-bold text-[#20252E]">08. GST Breakdown</p>
                    <p>Pricing is exclusive of GST. Statutory government portal fees are billed at actuals.</p>
                    <p>Currency: INR • ArthoVista Advisory Pvt. Ltd.</p>
                  </div>
                  <div className="w-full sm:w-64 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3] p-3 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Gross Subtotal</span>
                      <span className="tabular-nums font-medium">{formatInr(snapshot.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Total Discount</span>
                      <span className="tabular-nums font-medium text-[#16A34A]">
                        - {formatInr(snapshot.totalDiscount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Taxable Amount</span>
                      <span className="tabular-nums font-medium">{formatInr(snapshot.taxableAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#667085]">Total GST</span>
                      <span className="tabular-nums font-medium">{formatInr(snapshot.totalTax)}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-[#EA580C]/40 text-sm font-bold text-[#EA580C]">
                      <span>Grand Total</span>
                      <span className="tabular-nums">{formatInr(snapshot.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                {/* 09-11 */}
                <div className="grid grid-cols-1 gap-3 text-xs">
                  <div>
                    <h4 className="font-bold text-[#20252E] border-l-3 border-[#EA580C] pl-2.5 uppercase text-[11px]">
                      09. Payment Terms
                    </h4>
                    <p className="text-[#475467] pl-3 mt-1">{snapshot.paymentTerms}</p>
                  </div>
                  <div>
                    <h4 className="font-bold text-[#20252E] border-l-3 border-[#EA580C] pl-2.5 uppercase text-[11px]">
                      10. Terms &amp; Conditions
                    </h4>
                    <p className="text-[#475467] pl-3 mt-1 whitespace-pre-line">{snapshot.termsAndConditions}</p>
                  </div>
                  <div className="pt-2">
                    <h4 className="font-bold text-[#20252E] border-l-3 border-[#EA580C] pl-2.5 uppercase text-[11px] mb-2">
                      11. Authorized Signatory
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="border border-[#E5E5E3] rounded-lg p-3 bg-[#F8F8F7]/60">
                        <p className="text-[10px] font-bold uppercase text-[#667085]">
                          For ArthoVista Advisory Pvt. Ltd.
                        </p>
                        <div className="h-8 border-b border-[#D0D5DD] my-2" />
                        <p className="font-bold text-[#20252E]">{snapshot.preparedBy}</p>
                        <p className="text-[10px] text-[#667085]">{snapshot.preparedByEmail}</p>
                      </div>
                      <div className="border border-[#E5E5E3] rounded-lg p-3 bg-[#F8F8F7]/60">
                        <p className="text-[10px] font-bold uppercase text-[#667085]">
                          Accepted By {snapshot.clientName}
                        </p>
                        <div className="h-8 border-b border-[#D0D5DD] my-2" />
                        <p className="font-bold text-[#20252E]">{snapshot.contactPerson}</p>
                        <p className="text-[10px] text-[#667085]">Name, Designation &amp; Date</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
