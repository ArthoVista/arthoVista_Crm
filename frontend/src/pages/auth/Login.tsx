import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { inputBaseClass, labelBaseClass } from '../../components/ui';

const loginFormSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFields = z.infer<typeof loginFormSchema>;

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const loginStore = useAuthStore((state) => state.login);

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFields>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFields) => {
    setErrorMsg(null);
    try {
      const response = await api.post('/auth/login', data);
      const { token, user, organizations } = response.data.data;

      loginStore(token, user, organizations);

      if (organizations.length === 0) {
        navigate('/onboarding');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      const msg =
        err.response?.data?.message || 'Failed to authenticate. Please check connection.';
      setErrorMsg(msg);
    }
  };

  return (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-7 sm:p-8 shadow-clean-md">
      <div className="space-y-1.5 mb-6">
        <h2 className="text-xl font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
          Sign in to ArthoVista
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Enter your credentials to access your CRM workspace.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#DC2626]/15 dark:border-[#DC2626]/30 rounded-[8px] flex items-start gap-2 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className={labelBaseClass}>Email Address</label>
          <input
            type="email"
            autoComplete="email"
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

        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="block text-xs font-semibold text-[#20252E] dark:text-[#E5E5E3]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
              className={`${inputBaseClass} h-10 pr-10 text-sm ${
                errors.password ? 'border-[#DC2626]' : ''
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#98A2B3] hover:text-[#20252E] dark:hover:text-[#F8F8F7]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>
          )}
        </div>

        <div className="flex items-center">
          <input
            id="remember-me"
            type="checkbox"
            className="h-4 w-4 rounded border-[#E5E5E3] accent-[#EA580C]"
          />
          <label
            htmlFor="remember-me"
            className="ml-2 block text-xs text-[#667085] dark:text-[#98A2B3]"
          >
            Keep me signed in on this device
          </label>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-10 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-[#E5E5E3] dark:border-[#343B46] text-center text-xs text-[#667085] dark:text-[#98A2B3]">
        <span>Don't have an account? </span>
        <Link
          to="/register"
          className="font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C]"
        >
          Sign up
        </Link>
      </div>
    </div>
  );
};
