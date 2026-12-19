import React from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';

interface ProposalDemoModeBannerProps {
  onReset?: () => void;
  compact?: boolean;
  label?: string;
}

export const ProposalDemoModeBanner: React.FC<ProposalDemoModeBannerProps> = ({
  onReset,
  compact = false,
  label = 'Demo Mode — Isolated Mock Data Only. No database migrations, emails, WhatsApp messages, or real CRM transactions are executed.',
}) => {
  return (
    <div
      className={`rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/10 border border-[#FDE68A] dark:border-[#D97706]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
        compact ? 'px-3 py-2' : 'px-4 py-3'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2 text-xs text-[#92400E] dark:text-[#FBBF24]">
        <Sparkles className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 sm:mt-0 text-[#D97706]" />
        <span>
          <strong className="font-bold">DEMO MODE:</strong> {label}
        </span>
      </div>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#F59E0B]/40 bg-white dark:bg-[#20252E] text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FEF3C7] transition-colors self-start sm:self-auto flex-shrink-0"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset Demo Data</span>
        </button>
      )}
    </div>
  );
};
