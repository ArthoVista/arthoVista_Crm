import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../../services/api';
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { inputBaseClass, labelBaseClass } from '../../components/ui';

const forgotFormSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type ForgotFields = z.infer<typeof forgotFormSchema>;

export const ForgotPassword: React.FC = () => {
  const [isSent, setIsSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFields>({
    resolver: zodResolver(forgotFormSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotFields) => {
    setErrorMsg(null);
    try {
      const response = await api.post('/auth/forgot-password', data);
      setIsSent(true);
      if (response.data.devResetToken) {
        setDevToken(response.data.devResetToken);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to request reset link.');
    }
  };

  return (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-7 sm:p-8 shadow-clean-md max-w-md w-full mx-auto">
      <div className="space-y-1.5 mb-6">
        <h2 className="text-xl font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
          Reset Password
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Enter your email and we will send you a password reset link.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#DC2626]/15 dark:border-[#DC2626]/30 rounded-[8px] flex items-start gap-2 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isSent ? (
        <div className="space-y-4">
          <div className="p-3 bg-[#ECFDF3] border border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:border-[#16A34A]/30 rounded-[8px] flex items-start gap-2 text-[#16A34A] dark:text-[#4ADE80] text-xs">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Reset Link Sent</p>
              <p className="mt-0.5">
                Check your inbox for instructions. If your email is registered, you will receive a reset link.
              </p>
            </div>
          </div>

          {devToken && (
            <div className="p-3.5 bg-[#F8F8F7] dark:bg-[#171B22] rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] space-y-2 text-xs">
              <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] block">
                Development Helper
              </span>
              <p className="text-[11px] text-[#667085] font-mono break-all bg-white dark:bg-[#20252E] p-2 rounded border border-[#E5E5E3] dark:border-[#343B46]">
                {devToken}
              </p>
              <Link
                to={`/reset-password?token=${devToken}`}
                className="inline-flex items-center h-8 px-3 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors"
              >
                Proceed to Reset Password
              </Link>
            </div>
          )}

          <div className="text-center pt-2">
            <Link
              to="/login"
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C]"
            >
              Return to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className={labelBaseClass}>Email Address</label>
            <input
              type="email"
              placeholder="name@arthavista.com"
              {...register('email')}
              className={`${inputBaseClass} h-10 text-sm ${
                errors.email ? 'border-[#DC2626]' : ''
              }`}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send Reset Link</span>
            )}
          </button>

          <div className="text-center text-xs text-[#667085] dark:text-[#98A2B3] pt-2">
            <span>Remember your password? </span>
            <Link
              to="/login"
              className="font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C]"
            >
              Sign in
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};
