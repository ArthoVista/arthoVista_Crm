import React from 'react';
import { Loader2 } from 'lucide-react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="py-14 px-6 text-center flex flex-col items-center justify-center">
    <div className="w-11 h-11 rounded-xl bg-[#F8F8F7] dark:bg-[#272D37] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] dark:text-[#98A2B3] flex items-center justify-center mb-3">
      {icon}
    </div>
    <p className="text-sm font-semibold text-[#20252E] dark:text-[#F8F8F7]">{title}</p>
    {description && (
      <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1 max-w-sm">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface LoadingStateProps {
  label?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Loading...',
}) => (
  <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-2.5">
    <Loader2 className="h-5 w-5 animate-spin text-[#EA580C]" />
    <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
      {label}
    </span>
  </div>
);
