import React from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button, Card } from '../../../components/ui';

export const ProposalErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="px-4 py-3 rounded-xl bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/30 text-xs text-[#DC2626] dark:text-[#F87171] flex flex-wrap items-center justify-between gap-2"
  >
    <div className="flex items-center gap-2 min-w-0">
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <span className="font-medium break-words">{message}</span>
    </div>
    {onRetry && (
      <Button
        variant="secondary"
        size="sm"
        icon={<RotateCcw className="h-3 w-3" />}
        onClick={onRetry}
      >
        Retry
      </Button>
    )}
  </div>
);

export const ProposalSuccessBanner: React.FC<{
  message: string;
  onDismiss?: () => void;
}> = ({ message, onDismiss }) => (
  <div className="px-4 py-2.5 rounded-xl bg-[#ECFDF3] dark:bg-[#16A34A]/15 border border-[#BBF7D0] dark:border-[#16A34A]/30 text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-between gap-2">
    <div className="flex items-center gap-2">
      <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        className="text-[11px] underline font-semibold flex-shrink-0"
      >
        Dismiss
      </button>
    )}
  </div>
);

export const ProposalSkeletonCards: React.FC<{ count?: number }> = ({
  count = 4,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, idx) => (
      <Card key={idx} padding="md" className="animate-pulse space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-3 w-24 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
          <div className="h-8 w-8 rounded-lg bg-[#E5E5E3] dark:bg-[#343B46]" />
        </div>
        <div className="h-7 w-16 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
        <div className="h-2.5 w-28 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
      </Card>
    ))}
  </div>
);

export const ProposalTableSkeleton: React.FC<{ rows?: number }> = ({
  rows = 5,
}) => (
  <div className="divide-y divide-[#E5E5E3] dark:divide-[#343B46] border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px] overflow-hidden">
    {Array.from({ length: rows }).map((_, idx) => (
      <div key={idx} className="p-4 flex items-center justify-between gap-4 animate-pulse">
        <div className="space-y-2 flex-1">
          <div className="h-3 w-1/3 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
          <div className="h-2.5 w-1/2 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
        </div>
        <div className="h-5 w-20 rounded bg-[#E5E5E3] dark:bg-[#343B46]" />
      </div>
    ))}
  </div>
);
