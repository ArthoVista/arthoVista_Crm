import React from 'react';

export type BadgeTone =
  | 'neutral'
  | 'orange'
  | 'graphite'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    'bg-[#F8F8F7] text-[#667085] border-[#E5E5E3] dark:bg-[#272D37] dark:text-[#CBD5E1] dark:border-[#343B46]',
  orange:
    'bg-[#FFF1E8] text-[#EA580C] border-[#FFC299]/70 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30',
  graphite:
    'bg-[#20252E] text-white border-[#20252E] dark:bg-[#343B46] dark:text-[#F8F8F7] dark:border-[#475467]',
  success:
    'bg-[#ECFDF3] text-[#16A34A] border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/30',
  warning:
    'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A] dark:bg-[#D97706]/15 dark:text-[#FBBF24] dark:border-[#D97706]/30',
  danger:
    'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-[#DC2626]/15 dark:text-[#F87171] dark:border-[#DC2626]/30',
  info:
    'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE] dark:bg-[#2563EB]/15 dark:text-[#60A5FA] dark:border-[#2563EB]/30',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#667085]',
  orange: 'bg-[#EA580C]',
  graphite: 'bg-[#20252E] dark:bg-[#F8F8F7]',
  success: 'bg-[#16A34A]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#DC2626]',
  info: 'bg-[#2563EB]',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${DOT_CLASSES[tone]}`} />}
      {children}
    </span>
  );
};
