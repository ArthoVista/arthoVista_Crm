import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Save } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  LoadingState,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import {
  ProposalErrorBanner,
  ProposalSuccessBanner,
} from '../components/ProposalStateFeedback';
import type { ProposalMakerSettings } from '../types/proposal.types';
import { formatProposalCode } from '../utils/proposalCalculations';

export const ProposalSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const {
    data: settings,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['proposal-settings'],
    queryFn: () => proposalMakerApi.getSettings(),
    retry: 1,
  });

  const [form, setForm] = useState<ProposalMakerSettings | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (settings && !form) {
      setForm(settings);
    }
  }, [settings, form]);

  const saveMutation = useMutation({
    mutationFn: (payload: ProposalMakerSettings) =>
      proposalMakerApi.updateSettings(payload),
    onSuccess: (updated) => {
      setForm(updated);
      setSaveError(null);
      setSavedNotice('Proposal Maker settings saved to organization database.');
      void queryClient.invalidateQueries({ queryKey: ['proposal-settings'] });
    },
    onError: (err) => {
      setSaveError(extractApiErrorMessage(err, 'Failed to save settings.'));
    },
  });

  if (isLoading || (!form && !error)) {
    return (
      <Card padding="lg">
        <LoadingState label="Loading proposal settings..." />
      </Card>
    );
  }

  if (error || !form) {
    return (
      <ProposalErrorBanner
        message={extractApiErrorMessage(
          error,
          'Unable to load Proposal Maker settings.'
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  const previewCode = formatProposalCode(
    form.numberingPrefix,
    form.numberingFormat,
    1
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {savedNotice && (
        <ProposalSuccessBanner
          message={savedNotice}
          onDismiss={() => setSavedNotice(null)}
        />
      )}
      {saveError && <ProposalErrorBanner message={saveError} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="lg" className="space-y-4">
          <div className="border-b border-[#E5E5E3] dark:border-[#343B46] pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                Company Branding &amp; Logo
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                Single active settings record per organization.
              </p>
            </div>
            <Building2 className="h-4 w-4 text-[#EA580C]" />
          </div>

          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
            <div className="w-12 h-12 rounded-xl bg-[#20252E] p-2 flex items-center justify-center flex-shrink-0">
              <img
                src={form.companyLogo || '/logo.png'}
                alt="Company logo preview"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] truncate">
                {form.companyName}
              </p>
              <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] truncate">
                {form.companyWebsite || form.companyEmail || 'ArthoVista CRM'}
              </p>
            </div>
          </div>

          <Field label="Company Name" required>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, companyName: e.target.value } : f))
              }
              className={inputBaseClass}
            />
          </Field>

          <Field label="Company Website">
            <input
              type="text"
              value={form.companyWebsite || ''}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, companyWebsite: e.target.value } : f
                )
              }
              className={inputBaseClass}
            />
          </Field>

          <Field label="Company Logo URL / Path">
            <input
              type="text"
              value={form.companyLogo || ''}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, companyLogo: e.target.value } : f))
              }
              className={inputBaseClass}
            />
          </Field>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
            <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Company Details
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Contact Email">
              <input
                type="email"
                value={form.companyEmail || ''}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, companyEmail: e.target.value } : f
                  )
                }
                className={inputBaseClass}
              />
            </Field>
            <Field label="Contact Phone">
              <input
                type="text"
                value={form.companyPhone || ''}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, companyPhone: e.target.value } : f
                  )
                }
                className={inputBaseClass}
              />
            </Field>
          </div>

          <Field label="GSTIN">
            <input
              type="text"
              value={form.gstin || ''}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, gstin: e.target.value } : f))
              }
              className={inputBaseClass}
            />
          </Field>

          <Field label="Registered Office Address">
            <textarea
              rows={3}
              value={form.companyAddress || ''}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, companyAddress: e.target.value } : f
                )
              }
              className={textareaBaseClass}
            />
          </Field>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="border-b border-[#E5E5E3] dark:border-[#343B46] pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                Validity, GST &amp; Numbering Format
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                Used by the transactional backend sequence generator.
              </p>
            </div>
            <Badge tone="orange">{previewCode}</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Numbering Prefix">
              <input
                type="text"
                value={form.numberingPrefix}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, numberingPrefix: e.target.value } : f
                  )
                }
                className={inputBaseClass}
              />
            </Field>

            <Field
              label="Numbering Format"
              hint="Tokens: {PREFIX}, {YYYY}, {YY}, {SEQ}"
            >
              <input
                type="text"
                value={form.numberingFormat}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, numberingFormat: e.target.value } : f
                  )
                }
                className={inputBaseClass}
              />
            </Field>

            <Field label="Default Proposal Validity (Days)">
              <input
                type="number"
                min={1}
                max={365}
                value={form.defaultValidityDays}
                onChange={(e) =>
                  setForm((f) =>
                    f
                      ? {
                          ...f,
                          defaultValidityDays: Math.max(
                            1,
                            Number(e.target.value) || 15
                          ),
                        }
                      : f
                  )
                }
                className={inputBaseClass}
              />
            </Field>

            <Field label="Default GST Rate (%)">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.defaultTaxEnabled}
                  onChange={(e) =>
                    setForm((f) =>
                      f ? { ...f, defaultTaxEnabled: e.target.checked } : f
                    )
                  }
                  className="h-4 w-4 accent-[#EA580C]"
                />
                <input
                  type="number"
                  min={0}
                  max={28}
                  disabled={!form.defaultTaxEnabled}
                  value={form.defaultTaxEnabled ? form.defaultTaxRate : 0}
                  onChange={(e) =>
                    setForm((f) =>
                      f
                        ? {
                            ...f,
                            defaultTaxRate: Number(e.target.value) || 0,
                          }
                        : f
                    )
                  }
                  className={inputBaseClass}
                />
              </div>
            </Field>
          </div>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
            <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Default Payment Terms &amp; Conditions
            </h3>
          </div>

          <Field label="Default Payment Terms">
            <textarea
              rows={2}
              value={form.defaultPaymentTerms || ''}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, defaultPaymentTerms: e.target.value } : f
                )
              }
              className={textareaBaseClass}
            />
          </Field>

          <Field label="Default Terms & Conditions">
            <textarea
              rows={4}
              value={form.defaultTerms || ''}
              onChange={(e) =>
                setForm((f) =>
                  f ? { ...f, defaultTerms: e.target.value } : f
                )
              }
              className={textareaBaseClass}
            />
          </Field>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={saveMutation.isPending}
          icon={<Save className="h-3.5 w-3.5" />}
        >
          Save Proposal Settings
        </Button>
      </div>
    </form>
  );
};
