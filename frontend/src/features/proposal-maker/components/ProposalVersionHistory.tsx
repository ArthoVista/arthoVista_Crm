import React from 'react';
import { Download, Eye, GitCompare, History } from 'lucide-react';
import { Badge, Button, EmptyState } from '../../../components/ui';
import type { DemoProposalSnapshot } from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';
import { downloadProposalPdf } from '../utils/proposalPdfGenerator';

interface ProposalVersionHistoryProps {
  versions: DemoProposalSnapshot[];
  onViewSnapshot: (snapshot: DemoProposalSnapshot) => void;
  onDownloaded?: (versionNumber: number) => void;
}

export const ProposalVersionHistory: React.FC<ProposalVersionHistoryProps> = ({
  versions,
  onViewSnapshot,
  onDownloaded,
}) => {
  if (versions.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-5 w-5" />}
        title="No versions recorded"
        description="Version snapshots are preserved automatically whenever a proposal is shared or revised."
      />
    );
  }

  const ordered = [...versions].sort((a, b) => b.versionNumber - a.versionNumber);

  return (
    <div className="space-y-3">
      {ordered.map((ver, idx) => {
        const prev = ordered[idx + 1];
        const totalDelta = prev
          ? Math.round((ver.grandTotal - prev.grandTotal) * 100) / 100
          : 0;
        const itemCountDelta = prev
          ? ver.lineItems.length - prev.lineItems.length
          : 0;

        return (
          <div
            key={ver.versionNumber}
            className="p-3.5 rounded-xl border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#20252E] space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#EA580C] bg-[#FFF1E8] px-2 py-0.5 rounded-md">
                  v{ver.versionNumber}
                </span>
                <Badge tone={ver.status === 'accepted' ? 'success' : ver.status === 'rejected' ? 'danger' : 'info'}>
                  {ver.status.toUpperCase()}
                </Badge>
                <span className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {formatInr(ver.grandTotal)}
                </span>
              </div>
              <span className="text-[11px] text-[#667085] tabular-nums">
                {new Date(ver.createdAt).toLocaleString('en-IN')} • By {ver.createdBy}
              </span>
            </div>

            <p className="text-xs text-[#475467] dark:text-[#D0D5DD]">
              <strong>Change Reason:</strong> {ver.changeReason}
            </p>

            {prev && (totalDelta !== 0 || itemCountDelta !== 0 || prev.timeline !== ver.timeline) && (
              <div className="px-3 py-2 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] text-[11px] text-[#475467] flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                  <GitCompare className="h-3.5 w-3.5 text-[#EA580C]" />
                  <span>Diff vs v{prev.versionNumber}:</span>
                </span>
                {totalDelta !== 0 && (
                  <span
                    className={`font-semibold tabular-nums ${
                      totalDelta > 0 ? 'text-[#EA580C]' : 'text-[#16A34A]'
                    }`}
                  >
                    {totalDelta > 0 ? `+${formatInr(totalDelta)}` : formatInr(totalDelta)}
                  </span>
                )}
                {itemCountDelta !== 0 && (
                  <span>
                    {itemCountDelta > 0 ? `+${itemCountDelta}` : itemCountDelta} line item(s)
                  </span>
                )}
                {prev.timeline !== ver.timeline && <span>Timeline updated</span>}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                icon={<Eye className="h-3.5 w-3.5" />}
                onClick={() => onViewSnapshot(ver)}
              >
                View Snapshot
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  downloadProposalPdf(ver, { isDemoMode: true });
                  onDownloaded?.(ver.versionNumber);
                }}
              >
                Download v{ver.versionNumber} PDF
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
