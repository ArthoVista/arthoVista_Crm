import React from 'react';

export const inputBaseClass =
  'w-full h-9 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-xs text-[#20252E] dark:text-[#F8F8F7] placeholder:text-[#98A2B3] dark:placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const textareaBaseClass =
  'w-full p-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-xs text-[#20252E] dark:text-[#F8F8F7] placeholder:text-[#98A2B3] dark:placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C] transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const labelBaseClass =
  'block text-xs font-semibold text-[#20252E] dark:text-[#E5E5E3] mb-1.5';

interface FieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}) => (
  <div className="space-y-1">
    <label htmlFor={htmlFor} className={labelBaseClass}>
      {label}
      {required && <span className="text-[#EA580C] ml-0.5">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-[#667085] dark:text-[#98A2B3]">{hint}</p>
    ) : null}
  </div>
);
