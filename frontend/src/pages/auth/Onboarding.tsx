import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import {
  Building2, Briefcase, FileSignature, Wallet, ChevronRight,
  ChevronLeft, CheckCircle, Loader2, AlertCircle
} from 'lucide-react';
import { inputBaseClass, labelBaseClass } from '../../components/ui';

const onboardingSchema = z.object({
  name: z.string().min(1, 'Company name is required'),
  businessType: z.enum(['general', 'loan', 'registration', 'certification', 'custom']),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  email: z.string().email('Invalid email address'),
  website: z.string().url('Invalid website URL').optional().or(z.literal('')),
  gstin: z.string().length(15, 'GSTIN must be exactly 15 characters').optional().or(z.literal('')),
  pan: z.string().length(10, 'PAN must be exactly 10 characters').optional().or(z.literal('')),
  template: z.string().default('general_sales'),
});

type OnboardingFields = z.infer<typeof onboardingSchema>;

export const Onboarding: React.FC = () => {
  const navigate = useNavigate();
  const { user, organizations, isAuthenticated, setOrganizations, setActiveOrganizationId } =
    useAuthStore();
  const [step, setStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (organizations && organizations.length > 0) {
    return <Navigate to="/dashboard" replace />;
  }

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingFields>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: '',
      businessType: 'general',
      phone: '',
      email: user?.email || '',
      website: '',
      gstin: '',
      pan: '',
      template: 'general_sales',
    },
  });

  const selectedBusinessType = watch('businessType');

  React.useEffect(() => {
    if (selectedBusinessType === 'loan') {
      setValue('template', 'business_loan');
    } else if (selectedBusinessType === 'registration' || selectedBusinessType === 'certification') {
      setValue('template', 'registration_certification');
    } else {
      setValue('template', 'general_sales');
    }
  }, [selectedBusinessType, setValue]);

  const handleNextStep = async () => {
    if (step === 1) {
      const isValid = await trigger(['name', 'phone', 'email', 'website']);
      if (!isValid) {
        setErrorMsg('Please fix the errors in your company profile before continuing.');
        return;
      }
    }
    setErrorMsg(null);
    setStep((prev) => prev + 1);
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    setStep((prev) => prev - 1);
  };

  const onSubmit = async (data: OnboardingFields) => {
    setErrorMsg(null);
    try {
      const response = await api.post('/organizations/onboard', {
        name: data.name,
        businessType: data.businessType,
        phone: data.phone,
        email: data.email,
        website: data.website,
        gstin: data.gstin,
        pan: data.pan,
      });

      const meResponse = await api.get('/auth/me');
      const { organizations: updatedOrgs } = meResponse.data.data;

      setOrganizations(updatedOrgs);
      const newOrgId = response.data.data._id;
      setActiveOrganizationId(newOrgId);
      navigate('/dashboard');
    } catch (err: any) {
      const msg =
        err.response?.data?.message || 'Failed to complete onboarding. Please verify details.';
      setErrorMsg(msg);
    }
  };

  const businessTypes = [
    {
      value: 'general',
      label: 'General Sales & Service',
      icon: Building2,
      desc: 'For general trade, product sales, and custom consulting.',
    },
    {
      value: 'loan',
      label: 'Business Loan Consultancy',
      icon: Wallet,
      desc: 'Auto-configures document checklists and bank processing workflows.',
    },
    {
      value: 'registration',
      label: 'Business Registration Services',
      icon: FileSignature,
      desc: 'Configures government processing and company filing tracking.',
    },
    {
      value: 'certification',
      label: 'Certification Services',
      icon: CheckCircle,
      desc: 'Configures audit, verification, and certificate dispatch stages.',
    },
    {
      value: 'custom',
      label: 'Other Consulting Business',
      icon: Briefcase,
      desc: 'A clean setup to map your custom sales pipelines.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F8F7] dark:bg-[#171B22] flex items-center justify-center p-6">
      <div className="w-full max-w-3xl bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-8 md:p-10 shadow-clean-lg space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E3] dark:border-[#343B46]">
          <div>
            <h1 className="text-xl font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Workspace Configuration
            </h1>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
              Configure your organization profile and service templates.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C] text-xs font-semibold">
            Step {step} of 3
          </span>
        </div>

        {errorMsg && (
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#DC2626]/15 dark:border-[#DC2626]/30 rounded-[8px] flex items-start gap-2 text-[#DC2626] dark:text-[#F87171] text-xs font-medium">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                1. Company Profile
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelBaseClass}>
                    Company Name <span className="text-[#EA580C]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="ArthaVenture Consultants"
                    {...register('name')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelBaseClass}>
                    Company Phone <span className="text-[#EA580C]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="9999999999"
                    {...register('phone')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.phone.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelBaseClass}>
                    Company Email <span className="text-[#EA580C]">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="info@arthaventure.com"
                    {...register('email')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelBaseClass}>Website URL (Optional)</label>
                  <input
                    type="text"
                    placeholder="https://www.arthaventure.com"
                    {...register('website')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.website && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.website.message}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                  2. Business Operations Category
                </h2>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
                  Pre-configures custom status pipelines, checklists, and tax settings.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {businessTypes.map((t) => {
                  const Icon = t.icon;
                  const isSelected = selectedBusinessType === t.value;
                  return (
                    <div
                      key={t.value}
                      onClick={() => setValue('businessType', t.value as any)}
                      className={`flex items-start p-4 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-[#EA580C] bg-[#FFF1E8]/60 dark:bg-[#EA580C]/10'
                          : 'border-[#E5E5E3] dark:border-[#343B46] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-[8px] mr-3 ${
                          isSelected
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-[#F8F8F7] text-[#667085] dark:bg-[#272D37] dark:text-[#98A2B3]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                          {t.label}
                        </h3>
                        <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] mt-0.5 leading-relaxed">
                          {t.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                  3. Tax & Statutory Details (India)
                </h2>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
                  Configure Indian GST tax profiles to generate compliant billing receipts.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelBaseClass}>GSTIN Number (Optional)</label>
                  <input
                    type="text"
                    placeholder="27AAAAA1111A1Z1"
                    maxLength={15}
                    {...register('gstin')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.gstin && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.gstin.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelBaseClass}>Company PAN (Optional)</label>
                  <input
                    type="text"
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    {...register('pan')}
                    className={`${inputBaseClass} h-10 text-sm`}
                  />
                  {errors.pan && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.pan.message}</p>
                  )}
                </div>
              </div>
              <div className="p-3.5 bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-[8px] text-xs text-[#667085] dark:text-[#98A2B3]">
                By finalizing, standard GST components (CGST, SGST, IGST) with 18% rates will be pre-configured.
              </div>
            </div>
          )}

          <div className="flex justify-between items-center border-t border-[#E5E5E3] dark:border-[#343B46] pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={handlePrevStep}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Configuring CRM...</span>
                  </>
                ) : (
                  <>
                    <span>Finish Setup</span>
                    <CheckCircle className="h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
