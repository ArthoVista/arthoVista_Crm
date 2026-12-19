import React, { useState } from 'react';
import { ArrowRight, Clock, History } from 'lucide-react';
import {
  Badge,
  Button,
  Modal,
  inputBaseClass,
} from '../../../components/ui';
import {
  LIFECYCLE_STATUS_LABELS,
  LIFECYCLE_TRANSITIONS,
  type LifecycleStatus,
  type Phase4ProposalRecord,
} from '../demo/proposalPhase4DemoStore';

const PRIMARY_PIPELINE: LifecycleStatus[] = [
  'draft',
  'internal_review',
  'approval_pending',
  'approved',
  'sent',
  'viewed',
  'negotiation',
  'accepted',
  'converted',
];

interface ProposalLifecycleTrackerProps {
  proposal: Phase4ProposalRecord;
  onTransition: (toStatus: LifecycleStatus, reason: string) => void;
}

export const ProposalLifecycleTracker: React.FC<ProposalLifecycleTrackerProps> = ({
  proposal,
  onTransition,
}) => {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const allowedNext = LIFECYCLE_TRANSITIONS[proposal.status] || [];
  const activeIdx = PRIMARY_PIPELINE.indexOf(proposal.status);

  const handleClickTransition = (toStatus: LifecycleStatus) => {
    if ((toStatus === 'rejected' || toStatus === 'withdrawn') && reason.trim().length < 3) {
      setError(`Enter a reason (min 3 characters) before marking as ${toStatus}.`);
      return;
    }
    setError(null);
    onTransition(toStatus, reason.trim() || `Moved to ${LIFECYCLE_STATUS_LABELS[toStatus]}`);
    setReason('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="orange" dot>
            {LIFECYCLE_STATUS_LABELS[proposal.status]}
          </Badge>
          <span className="text-[11px] text-[#667085]">
            Valid next: {allowedNext.length > 0 ? allowedNext.length : 'Terminal'}
          </span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<History className="h-3.5 w-3.5" />}
          onClick={() => setHistoryOpen(true)}
        >
          Status History ({proposal.statusHistory.length})
        </Button>
      </div>

      {/* Horizontal stepper */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {PRIMARY_PIPELINE.map((st, idx) => {
          const isCurrent = st === proposal.status;
          const isDone = activeIdx > -1 && idx < activeIdx;
          return (
            <React.Fragment key={st}>
              <div
                className={`px-2.5 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap border ${
                  isCurrent
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : isDone
                      ? 'bg-[#ECFDF3] text-[#166534] border-[#BBF7D0]'
                      : 'bg-[#F8F8F7] text-[#667085] border-[#E5E5E3]'
                }`}
              >
                {LIFECYCLE_STATUS_LABELS[st]}
              </div>
              {idx < PRIMARY_PIPELINE.length - 1 && (
                <ArrowRight className="h-3 w-3 text-[#98A2B3] flex-shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {allowedNext.length > 0 && (
        <div className="space-y-2 pt-1">
          {error && (
            <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>
          )}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Transition note (required for Withdraw / Reject)..."
              className={`${inputBaseClass} sm:max-w-xs`}
            />
            <div className="flex flex-wrap gap-1.5">
              {allowedNext.map((nextSt) => (
                <Button
                  key={nextSt}
                  variant={
                    nextSt === 'rejected' || nextSt === 'withdrawn'
                      ? 'danger'
                      : nextSt === 'accepted' || nextSt === 'converted'
                        ? 'primary'
                        : 'secondary'
                  }
                  size="sm"
                  onClick={() => handleClickTransition(nextSt)}
                >
                  → {LIFECYCLE_STATUS_LABELS[nextSt]}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={`Status History · ${proposal.proposalNumber}`}
        maxWidth="lg"
      >
        <div className="space-y-2.5">
          {proposal.statusHistory.map((h) => (
            <div
              key={h.id}
              className="p-3 rounded-lg border border-[#E5E5E3] bg-[#F8F8F7] text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#20252E]">
                  {h.fromStatus ? `${LIFECYCLE_STATUS_LABELS[h.fromStatus]} → ` : ''}
                  {LIFECYCLE_STATUS_LABELS[h.toStatus]}
                </span>
                <span className="text-[10px] text-[#667085] inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {new Date(h.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-[#475467]">{h.reason}</p>
              <p className="text-[10px] text-[#667085]">Actor: {h.actor}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
