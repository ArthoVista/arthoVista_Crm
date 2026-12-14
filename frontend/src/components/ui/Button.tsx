import React from 'react';

export type ButtonVariant = 'primary' | 'graphite' | 'secondary' | 'ghost' | 'danger' | 'soft-orange';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#EA580C] text-white hover:bg-[#C2410C] border border-[#EA580C] shadow-xs',
  graphite:
    'bg-[#20252E] text-white hover:bg-[#343B46] border border-[#20252E] dark:bg-[#F8F8F7] dark:text-[#171B22] dark:hover:bg-[#E5E5E3] dark:border-[#F8F8F7]',
  secondary:
    'bg-white text-[#20252E] border border-[#E5E5E3] hover:bg-[#F8F8F7] hover:border-[#D0D5DD] dark:bg-[#20252E] dark:text-[#F8F8F7] dark:border-[#343B46] dark:hover:bg-[#272D37]',
  ghost:
    'bg-transparent text-[#667085] hover:text-[#20252E] hover:bg-[#F1F1EF] border border-transparent dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#272D37]',
  danger:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-[#DC2626]',
  'soft-orange':
    'bg-[#FFF1E8] text-[#EA580C] border border-[#FFC299]/70 hover:bg-[#FFE0CC] dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30 dark:hover:bg-[#EA580C]/25',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-[8px] gap-1.5',
  md: 'h-9 px-3.5 text-xs rounded-[8px] gap-2',
  lg: 'h-10 px-4 text-sm rounded-[8px] gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
};
