import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../../services/api';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { inputBaseClass, labelBaseClass } from '../../components/ui';

const registerFormSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  organizationName: z.string().min(1, 'Company name is required'),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  businessType: z.enum(['general', 'loan', 'registration', 'certification', 'custom']),
});

type RegisterFields = z.infer<typeof registerFormSchema>;

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFields>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      organizationName: 'Artho Vista CRM',
      phone: '',
      businessType: 'general',
    },
  });

  const onSubmit = async (data: RegisterFields) => {
    setErrorMsg(null);
    try {
      await api.post('/auth/register', data);
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err: any) {
      const msg =
        err.response?.data?.message || 'Failed to register account. Please check connection.';
      setErrorMsg(msg);
    }
  };

  if (success) {
    return (
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-8 shadow-clean-md text-center space-y-4">
        <div className="w-11 h-11 bg-[#ECFDF3] dark:bg-[#16A34A]/15 text-[#16A34A] rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-[#20252E] dark:text-[#F8F8F7]">
          Registration Successful
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Your staff account has been created. Redirecting to sign in...
        </p>
        <div className="flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#EA580C]" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-7 sm:p-8 shadow-clean-md max-h-[88vh] overflow-y-auto">
      <div className="space-y-1.5 mb-5">
        <h2 className="text-xl font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
          Create Staff Account
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Register your employee account for ArthoVista CRM.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#DC2626]/15 dark:border-[#DC2626]/30 rounded-[8px] flex items-start gap-2 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelBaseClass}>First Name</label>
            <input
              type="text"
              placeholder="Shivam"
              {...register('firstName')}
              className={`${inputBaseClass} ${errors.firstName ? 'border-[#DC2626]' : ''}`}
            />
            {errors.firstName && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{errors.firstName.message}</p>
            )}
          </div>
          <div>
            <label className={labelBaseClass}>Last Name</label>
            <input
              type="text"
              placeholder="Thakur"
              {...register('lastName')}
              className={`${inputBaseClass} ${errors.lastName ? 'border-[#DC2626]' : ''}`}
            />
            {errors.lastName && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{errors.lastName.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className={labelBaseClass}>Email Address</label>
            <input
              type="email"
              placeholder="name@company.com"
              {...register('email')}
              className={`${inputBaseClass} ${errors.email ? 'border-[#DC2626]' : ''}`}
            />
            {errors.email && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{errors.email.message}</p>
            )}
          </div>
          <div>
            <label className={labelBaseClass}>Phone Number</label>
            <input
              type="text"
              placeholder="9876543210"
              {...register('phone')}
              className={`${inputBaseClass} ${errors.phone ? 'border-[#DC2626]' : ''}`}
            />
            {errors.phone && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{errors.phone.message}</p>
            )}
          </div>
        </div>

        <div className="border-t border-[#E5E5E3] dark:border-[#343B46] pt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className={labelBaseClass}>Company Name</label>
            <input
              type="text"
              placeholder="Acme Consultancy Services"
              {...register('organizationName')}
              className={`${inputBaseClass} ${errors.organizationName ? 'border-[#DC2626]' : ''}`}
            />
            {errors.organizationName && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{errors.organizationName.message}</p>
            )}
          </div>
          <div>
            <label className={labelBaseClass}>Business Category</label>
            <select {...register('businessType')} className={inputBaseClass}>
              <option value="general">General Sales & Service</option>
              <option value="loan">Loan Consultancy</option>
              <option value="registration">Business Registration</option>
              <option value="certification">Certification Services</option>
              <option value="custom">Other Consulting</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelBaseClass}>Password</label>
          <input
            type="password"
            placeholder="Minimum 6 characters"
            {...register('password')}
            className={`${inputBaseClass} ${errors.password ? 'border-[#DC2626]' : ''}`}
          />
          {errors.password && (
            <p className="mt-1 text-[11px] text-[#DC2626]">{errors.password.message}</p>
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
              <span>Creating Account...</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-[#E5E5E3] dark:border-[#343B46] text-center text-xs text-[#667085] dark:text-[#98A2B3]">
        <span>Already have an account? </span>
        <Link
          to="/login"
          className="font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C]"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
};
