import React, { useState } from 'react';
import { ArrowRightLeft, Briefcase, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { Badge, Button, Modal } from '../../../components/ui';
import type { DemoProposalRecord } from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';

interface ProposalConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: DemoProposalRecord | null;
  onConfirm: (destination: 'quotation' | 'deal') => void;
}

export const ProposalConversionModal: React.FC<ProposalConversionModalProps> = ({
  isOpen,
  onClose,
  proposal,
  onConfirm,
}) => {
  const [destination, setDestination] = useState<'quotation' | 'deal'>('quotation');

  if (!proposal) return null;

  const latest =
    proposal.versions.find((v) => v.versionNumber === proposal.currentVersion) ||
    proposal.versions[proposal.versions.length - 1];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Convert Proposal · ${proposal.proposalNumber}`}
      subtitle="Simulated CRM conversion inside isolated Demo Mode (no real quotation or deal created)."
      maxWidth="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {!proposal.conversion && proposal.status === 'accepted' && (
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
              onClick={() => onConfirm(destination)}
            >
              Confirm Demo Conversion
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="px-3 py-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E]">
          <strong>Demo Mode Only:</strong> Creates a simulated reference inside Demo Store. Existing Quotations &amp; OT Pipeline tables remain completely untouched.
        </div>

        {proposal.conversion ? (
          <div className="p-4 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] space-y-2 text-xs text-[#166534]">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle2 className="h-4 w-4" />
              <span>Already Converted (Demo)</span>
            </div>
            <p>
              Reference <strong>{proposal.conversion.referenceCode}</strong> created from{' '}
              <strong>{proposal.conversion.proposalNumber}</strong> as{' '}
              <strong>
                {proposal.conversion.destination === 'quotation'
                  ? 'CRM Quotation'
                  : 'CRM Deal / OT Pipeline'}
              </strong>{' '}
              on {new Date(proposal.conversion.convertedAt).toLocaleString('en-IN')}.
            </p>
            <p className="text-[11px]">
              Duplicate conversion is automatically prevented.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDestination('quotation')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  destination === 'quotation'
                    ? 'border-[#EA580C] bg-[#FFF1E8]/60 ring-1 ring-[#EA580C]'
                    : 'border-[#E5E5E3] bg-white hover:border-[#EA580C]/40'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4 text-[#EA580C] mb-1.5" />
                <p className="text-xs font-bold text-[#20252E]">
                  Existing CRM Quotation (Demo)
                </p>
                <p className="text-[11px] text-[#667085] mt-0.5">
                  Simulate QT-DEMO record preserving accepted line items &amp; GST.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDestination('deal')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  destination === 'deal'
                    ? 'border-[#EA580C] bg-[#FFF1E8]/60 ring-1 ring-[#EA580C]'
                    : 'border-[#E5E5E3] bg-white hover:border-[#EA580C]/40'
                }`}
              >
                <Briefcase className="h-4 w-4 text-[#EA580C] mb-1.5" />
                <p className="text-xs font-bold text-[#20252E]">
                  CRM Deal / OT Pipeline (Demo)
                </p>
                <p className="text-[11px] text-[#667085] mt-0.5">
                  Simulate DEAL-DEMO handoff referencing the accepted proposal.
                </p>
              </button>
            </div>

            <div className="rounded-xl bg-[#F8F8F7] border border-[#E5E5E3] p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase font-semibold text-[#667085]">Client</p>
                <p className="font-bold text-[#20252E] mt-0.5">{proposal.clientName}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-semibold text-[#667085]">Salesperson</p>
                <p className="font-bold text-[#20252E] mt-0.5">{proposal.salespersonName}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-semibold text-[#667085]">Accepted Amount</p>
                <p className="font-bold text-[#EA580C] mt-0.5 tabular-nums">
                  {formatInr(latest.grandTotal)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-semibold text-[#667085]">GST Included</p>
                <p className="font-bold text-[#20252E] mt-0.5 tabular-nums">
                  {formatInr(latest.totalTax)}
                </p>
              </div>
              <div className="col-span-2 pt-2 border-t border-[#E5E5E3]">
                <p className="text-[10px] uppercase font-semibold text-[#667085] mb-1">
                  Services ({latest.lineItems.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {latest.lineItems.map((it) => (
                    <Badge key={it.id} tone="neutral">
                      {it.name} · {formatInr(it.lineTotal)}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
