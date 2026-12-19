import React, { useState } from 'react';
import { CheckCircle2, MessageSquare, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, inputBaseClass } from '../../../components/ui';
import type {
  ApprovalStageKey,
  ProposalApprovalChain,
} from '../demo/proposalPhase4DemoStore';

interface ProposalApprovalWorkflowProps {
  chain: ProposalApprovalChain;
  actingUser: string;
  onDecide: (
    stageKey: ApprovalStageKey,
    decision: 'approved' | 'rejected' | 'changes_requested',
    comment: string
  ) => void;
}

export const ProposalApprovalWorkflow: React.FC<ProposalApprovalWorkflowProps> = ({
  chain,
  actingUser,
  onDecide,
}) => {
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAction = (
    stageKey: ApprovalStageKey,
    decision: 'approved' | 'rejected' | 'changes_requested'
  ) => {
    try {
      setError(null);
      onDecide(stageKey, decision, comment);
      setComment('');
    } catch (err: any) {
      setError(err?.message || 'Unable to record approval decision.');
    }
  };

  return (
    <div className="p-4 rounded-xl border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#20252E] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#EA580C]" />
          <span className="font-mono text-xs font-bold text-[#EA580C]">
            {chain.proposalNumber}
          </span>
          <span className="text-xs text-[#667085]">
            Created by <strong>{chain.creatorName}</strong>
          </span>
        </div>
        <Badge
          tone={
            chain.overallStatus === 'approved'
              ? 'success'
              : chain.overallStatus === 'rejected'
                ? 'danger'
                : chain.overallStatus === 'changes_requested'
                  ? 'warning'
                  : 'info'
          }
          dot
        >
          {chain.overallStatus.replace('_', ' ').toUpperCase()}
        </Badge>
      </div>

      {error && (
        <p className="px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
        {chain.stages.map((st, idx) => {
          const isCurrent =
            idx === chain.currentStageIndex &&
            st.status === 'pending' &&
            chain.overallStatus === 'pending';
          return (
            <div
              key={st.stage}
              className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                isCurrent
                  ? 'border-[#EA580C] bg-[#FFF1E8]/50'
                  : st.status === 'approved'
                    ? 'border-[#BBF7D0] bg-[#ECFDF3]/70'
                    : st.status === 'rejected'
                      ? 'border-[#FECACA] bg-[#FEF2F2]/70'
                      : 'border-[#E5E5E3] bg-[#F8F8F7]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-[#20252E]">
                  {idx + 1}. {st.label}
                </span>
              </div>
              <Badge
                tone={
                  st.status === 'approved'
                    ? 'success'
                    : st.status === 'rejected'
                      ? 'danger'
                      : st.status === 'changes_requested'
                        ? 'warning'
                        : 'neutral'
                }
              >
                {st.status.replace('_', ' ').toUpperCase()}
              </Badge>
              <p className="text-[10px] text-[#667085]">Reviewer: {st.reviewer}</p>
              {st.comment && (
                <p className="text-[10px] text-[#475467] italic">&ldquo;{st.comment}&rdquo;</p>
              )}
              {isCurrent && (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={`Comment as ${actingUser}...`}
                    className={`${inputBaseClass} !h-7 !text-[11px]`}
                  />
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle2 className="h-3 w-3" />}
                      onClick={() => handleAction(st.stage, 'approved')}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<MessageSquare className="h-3 w-3" />}
                      onClick={() => handleAction(st.stage, 'changes_requested')}
                    >
                      Revise
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<XCircle className="h-3 w-3" />}
                      onClick={() => handleAction(st.stage, 'rejected')}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
