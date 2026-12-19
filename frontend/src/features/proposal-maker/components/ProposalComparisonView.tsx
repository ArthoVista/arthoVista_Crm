import React from 'react';
import { Badge } from '../../../components/ui';
import type { DemoProposalSnapshot } from '../demo/proposalDemoStore';
import { compareSnapshots } from '../demo/proposalNegotiationService';
import { formatInr } from '../utils/proposalCalculations';

interface ProposalComparisonViewProps {
  left: DemoProposalSnapshot;
  right: DemoProposalSnapshot;
}

export const ProposalComparisonView: React.FC<ProposalComparisonViewProps> = ({
  left,
  right,
}) => {
  const diff = compareSnapshots(left, right);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge tone="success">{diff.addedServices.length} Added</Badge>
        <Badge tone="danger">{diff.removedServices.length} Removed</Badge>
        <Badge tone="warning">{diff.modifiedServices.length} Modified</Badge>
        <Badge tone="info">
          {diff.rows.filter((r) => r.changed).length} Field Change(s)
        </Badge>
      </div>

      <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#20252E] text-white text-[10px] uppercase">
            <tr>
              <th className="py-2.5 px-3 w-44">Field</th>
              <th className="py-2.5 px-3">
                {left.proposalNumber} · v{left.versionNumber}
              </th>
              <th className="py-2.5 px-3">
                {right.proposalNumber} · v{right.versionNumber}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
            {diff.rows.map((row) => (
              <tr
                key={row.field}
                className={row.changed ? 'bg-[#FFFBEB]/70 dark:bg-[#D97706]/10' : ''}
              >
                <td className="py-2.5 px-3 font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                  {row.field}
                  {row.changed && (
                    <span className="ml-1.5 text-[9px] font-bold text-[#D97706] uppercase">
                      Changed
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-[#475467] dark:text-[#D0D5DD] whitespace-pre-line">
                  {row.leftValue}
                </td>
                <td className="py-2.5 px-3 text-[#20252E] dark:text-[#F8F8F7] font-medium whitespace-pre-line">
                  {row.rightValue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(diff.addedServices.length > 0 ||
        diff.removedServices.length > 0 ||
        diff.modifiedServices.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0]">
            <p className="font-bold text-[#166534] mb-1">Added Services</p>
            {diff.addedServices.length === 0 ? (
              <p className="text-[#667085]">None</p>
            ) : (
              diff.addedServices.map((s) => <p key={s}>+ {s}</p>)
            )}
          </div>
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <p className="font-bold text-[#991B1B] mb-1">Removed Services</p>
            {diff.removedServices.length === 0 ? (
              <p className="text-[#667085]">None</p>
            ) : (
              diff.removedServices.map((s) => <p key={s}>- {s}</p>)
            )}
          </div>
          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
            <p className="font-bold text-[#92400E] mb-1">Modified Pricing</p>
            {diff.modifiedServices.length === 0 ? (
              <p className="text-[#667085]">None</p>
            ) : (
              diff.modifiedServices.map((m) => (
                <p key={m.name} className="tabular-nums">
                  {m.name}: {formatInr(m.leftTotal)} → <strong>{formatInr(m.rightTotal)}</strong>
                </p>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
