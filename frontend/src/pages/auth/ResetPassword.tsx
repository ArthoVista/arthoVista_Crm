import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../../services/api';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { inputBaseClass, labelBaseClass } from '../../components/ui';

const resetFormSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters long'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type ResetFields = z.infer<typeof resetFormSchema>;

export const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [showPassword, setShowPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFields>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: ResetFields) => {
    if (!token) {
      setErrorMsg('Reset token is missing in URL parameter.');
      return;
    }
    setErrorMsg(null);
    try {
      await api.post('/auth/reset-password', {
        token,
        password: data.password,
      });
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || 'Failed to reset password. Token may be expired.'
      );
    }
  };

  return (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-7 sm:p-8 shadow-clean-md max-w-md w-full mx-auto">
      <div className="space-y-1.5 mb-6">
        <h2 className="text-xl font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
          Create New Password
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Choose a new secure password for your account.
        </p>
      </div>

      {!token && (
        <div className="mb-4 p-3 bg-[#FFFBEB] border border-[#FDE68A] dark:bg-[#D97706]/15 dark:border-[#D97706]/30 rounded-[8px] text-[#D97706] dark:text-[#FBBF24] text-xs">
          <strong>Warning:</strong> No reset token found. Please use the link sent to your email or request a new one.
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#DC2626]/15 dark:border-[#DC2626]/30 rounded-[8px] flex items-start gap-2 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isSuccess ? (
        <div className="space-y-4 text-center">
          <div className="p-3 bg-[#ECFDF3] border border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:border-[#16A34A]/30 rounded-[8px] flex items-start gap-2 text-[#16A34A] dark:text-[#4ADE80] text-xs text-left">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Password Reset Successful</p>
              <p className="mt-0.5">
                Your password has been updated. You can now sign in with your new credentials.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center h-9 px-5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors"
          >
            Sign In Now
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className={labelBaseClass}>New Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                {...register('password')}
                className={`${inputBaseClass} h-10 pr-10 text-sm ${
                  errors.password ? 'border-[#DC2626]' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#98A2B3] hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className={labelBaseClass}>Confirm Password</label>
            <input
              type="password"
              placeholder="••••••••"
              {...register('confirmPassword')}
              className={`${inputBaseClass} h-10 text-sm ${
                errors.confirmPassword ? 'border-[#DC2626]' : ''
              }`}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !token}
            className="w-full h-10 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Resetting...</span>
              </>
            ) : (
              <span>Reset Password</span>
            )}
          </button>

          <div className="text-center text-xs text-[#667085] dark:text-[#98A2B3]">
            <Link
              to="/login"
              className="font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C]"
            >
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};
