import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Eye,
  FileText,
  Layers,
  PackagePlus,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  LoadingState,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import { api } from '../../../services/api';
import { useAuthStore } from '../../../store/authStore';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import { ProposalPreviewModal } from '../components/ProposalPreviewModal';
import {
  ProposalErrorBanner,
  ProposalSuccessBanner,
} from '../components/ProposalStateFeedback';
import type {
  DiscountType,
  ProposalRecord,
  ProposalServiceItem,
} from '../types/proposal.types';
import {
  calculateProposalTotals,
  calculateServiceLineItem,
  formatInr,
  validateProposalLineItem,
} from '../utils/proposalCalculations';

type EditorStep = 'basic' | 'services' | 'content';

const STEP_LABELS: Array<{ id: EditorStep; num: string; title: string }> = [
  { id: 'basic', num: 'A', title: 'Basic Information' },
  { id: 'services', num: 'B', title: 'Services & Pricing' },
  { id: 'content', num: 'C', title: 'Proposal Content' },
];

export const CreateProposalPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const templateParamId = searchParams.get('templateId');

  const user = useAuthStore((s) => s.user);

  const { data: crmLeads = [] } = useQuery({
    queryKey: ['proposal-maker-leads-dropdown'],
    queryFn: async () => {
      const res = await api.get('/leads', { params: { limit: 100 } });
      return res.data?.data?.leads || [];
    },
    retry: 1,
  });

  const { data: crmReps = [] } = useQuery({
    queryKey: ['proposal-maker-reps'],
    queryFn: async () => {
      const res = await api.get('/assignment/config');
      return res.data?.data?.reps || [];
    },
    retry: 1,
  });

  const { data: services = [] } = useQuery({
    queryKey: ['proposal-services'],
    queryFn: () => proposalMakerApi.listServices(),
    retry: 1,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['proposal-templates'],
    queryFn: () => proposalMakerApi.listTemplates(),
    retry: 1,
  });

  const { data: settings } = useQuery({
    queryKey: ['proposal-settings'],
    queryFn: () => proposalMakerApi.getSettings(),
    retry: 1,
  });

  const {
    data: editingProposal,
    isLoading: loadingEdit,
    error: loadEditError,
  } = useQuery({
    queryKey: ['proposal-detail', editId],
    queryFn: () => proposalMakerApi.getProposal(editId!),
    enabled: Boolean(editId),
    retry: 1,
  });

  const activeCatalogServices = useMemo(
    () => services.filter((s) => s.isActive),
    [services]
  );

  const todayYmd = new Date().toISOString().slice(0, 10);
  const validityDays = settings?.defaultValidityDays ?? 15;
  const defaultValidYmd = new Date(Date.now() + validityDays * 86400000)
    .toISOString()
    .slice(0, 10);

  const [activeStep, setActiveStep] = useState<EditorStep>('basic');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templateParamId || ''
  );
  const [title, setTitle] = useState('');
  const [leadId, setLeadId] = useState('');
  const [clientName, setClientName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [proposalDate, setProposalDate] = useState(todayYmd);
  const [validUntil, setValidUntil] = useState(defaultValidYmd);
  const [assignedSalespersonId, setAssignedSalespersonId] = useState<string>(
    user?.id || ''
  );
  const [changeReason, setChangeReason] = useState('');

  const [items, setItems] = useState<ProposalServiceItem[]>([]);
  const [catalogPickId, setCatalogPickId] = useState('');

  const [executiveSummary, setExecutiveSummary] = useState('');
  const [clientRequirements, setClientRequirements] = useState('');
  const [scopeOfWork, setScopeOfWork] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [timeline, setTimeline] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');

  const [hydratedId, setHydratedId] = useState<string | null>(null);
  const [settingsSeeded, setSettingsSeeded] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (settings && !editId && !settingsSeeded) {
      setPaymentTerms(settings.defaultPaymentTerms || '');
      setTermsAndConditions(settings.defaultTerms || '');
      setValidUntil(
        new Date(Date.now() + settings.defaultValidityDays * 86400000)
          .toISOString()
          .slice(0, 10)
      );
      setSettingsSeeded(true);
    }
  }, [settings, editId, settingsSeeded]);

  useEffect(() => {
    if (editingProposal && hydratedId !== editingProposal.id) {
      setSelectedTemplateId(editingProposal.templateId || '');
      setTitle(editingProposal.title);
      setLeadId(editingProposal.leadId || '');
      setClientName(editingProposal.clientName);
      setContactPerson(editingProposal.contactPerson || '');
      setClientEmail(editingProposal.clientEmail || '');
      setClientPhone(editingProposal.clientPhone || '');
      setClientAddress(editingProposal.clientAddress || '');
      setProposalDate(String(editingProposal.proposalDate).slice(0, 10));
      setValidUntil(String(editingProposal.validUntil).slice(0, 10));
      setAssignedSalespersonId(
        editingProposal.assignedSalespersonId || user?.id || ''
      );
      setItems(editingProposal.lineItems || []);
      setExecutiveSummary(editingProposal.executiveSummary || '');
      setClientRequirements(editingProposal.clientRequirements || '');
      setScopeOfWork(editingProposal.scopeOfWork || '');
      setDeliverables(editingProposal.deliverables || '');
      setTimeline(editingProposal.timeline || '');
      setPaymentTerms(editingProposal.paymentTerms || '');
      setTermsAndConditions(editingProposal.termsAndConditions || '');
      setHydratedId(editingProposal.id);
    }
  }, [editingProposal, hydratedId, user?.id]);

  const applyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;

    if (!title.trim()) setTitle(`${tpl.name} Proposal`);
    const content = tpl.templateContent || {};
    if (content.executiveSummary) setExecutiveSummary(content.executiveSummary);
    if (content.clientRequirements) setClientRequirements(content.clientRequirements);
    if (content.scopeOfWork) setScopeOfWork(content.scopeOfWork);
    if (content.deliverables) setDeliverables(content.deliverables);
    if (content.timeline) setTimeline(content.timeline);
    if (tpl.defaultPaymentTerms) setPaymentTerms(tpl.defaultPaymentTerms);
    if (content.termsAndConditions) setTermsAndConditions(content.termsAndConditions);

    if (
      Array.isArray(content.defaultServiceIds) &&
      content.defaultServiceIds.length > 0 &&
      items.length === 0
    ) {
      const seeded = content.defaultServiceIds
        .map((srvId, idx) => {
          const srv = services.find((s) => s.id === srvId);
          if (!srv) return null;
          const calc = calculateServiceLineItem({
            quantity: 1,
            unitPrice: srv.defaultPrice,
            discountType: 'percentage',
            discountValue: 0,
            taxApplicable: srv.taxApplicable,
            taxRate: srv.defaultTaxRate,
          });
          return {
            id: `li-tpl-${Date.now()}-${idx}`,
            serviceId: srv.id,
            name: srv.name,
            category: srv.category,
            description: srv.description || '',
            ...calc,
          };
        })
        .filter(Boolean) as ProposalServiceItem[];
      if (seeded.length > 0) setItems(seeded);
    }
  };

  useEffect(() => {
    if (!editId && templateParamId && templates.length > 0) {
      applyTemplate(templateParamId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateParamId, editId, templates.length]);

  const handleLeadSelect = (selectedId: string) => {
    setLeadId(selectedId);
    const lead = (crmLeads as any[]).find(
      (l) => String(l._id || l.id) === selectedId
    );
    if (!lead) return;
    if (lead.company) setClientName(lead.company);
    else if (lead.name) setClientName(lead.name);
    if (lead.name) setContactPerson(lead.name);
    if (lead.email) setClientEmail(lead.email);
    if (lead.phone) setClientPhone(lead.phone);
    if (lead.location) setClientAddress(lead.location);
  };

  const addCatalogService = (serviceId: string) => {
    const srv = services.find((s) => s.id === serviceId);
    if (!srv) return;
    const calc = calculateServiceLineItem({
      quantity: 1,
      unitPrice: srv.defaultPrice,
      discountType: 'percentage',
      discountValue: 0,
      taxApplicable: srv.taxApplicable,
      taxRate: srv.defaultTaxRate,
    });
    setItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        serviceId: srv.id,
        name: srv.name,
        category: srv.category,
        description: srv.description || '',
        ...calc,
      },
    ]);
    setCatalogPickId('');
  };

  const addCustomService = () => {
    const calc = calculateServiceLineItem({
      quantity: 1,
      unitPrice: 0,
      discountType: 'percentage',
      discountValue: 0,
      taxApplicable: settings?.defaultTaxEnabled ?? true,
      taxRate: settings?.defaultTaxRate ?? 18,
    });
    setItems((prev) => [
      ...prev,
      {
        id: `li-custom-${Date.now()}`,
        serviceId: null,
        name: '',
        category: 'Custom Service',
        description: '',
        ...calc,
      },
    ]);
  };

  const updateLineItem = (
    itemId: string,
    patch: Partial<
      Pick<
        ProposalServiceItem,
        | 'name'
        | 'description'
        | 'quantity'
        | 'unitPrice'
        | 'discountType'
        | 'discountValue'
        | 'taxApplicable'
        | 'taxRate'
      >
    >
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const merged = { ...item, ...patch };
        const calc = calculateServiceLineItem({
          quantity: merged.quantity,
          unitPrice: merged.unitPrice,
          discountType: merged.discountType,
          discountValue: merged.discountValue,
          taxApplicable: merged.taxApplicable,
          taxRate: merged.taxRate,
        });
        return { ...merged, ...calc };
      })
    );
  };

  const totals = useMemo(() => calculateProposalTotals(items), [items]);

  const requiresVersionRevision =
    editingProposal?.status === 'sent' ||
    editingProposal?.status === 'viewed' ||
    (editingProposal?.status === 'rejected' && Boolean(editingProposal?.sentAt));

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        clientName: clientName.trim(),
        contactPerson: contactPerson.trim() || null,
        clientEmail: clientEmail.trim() || null,
        clientPhone: clientPhone.trim() || null,
        clientAddress: clientAddress.trim() || null,
        leadId: leadId || null,
        assignedSalespersonId: assignedSalespersonId || null,
        templateId: selectedTemplateId || null,
        proposalDate,
        validUntil,
        executiveSummary,
        clientRequirements,
        scopeOfWork,
        deliverables,
        timeline,
        paymentTerms,
        termsAndConditions,
        items: items.map((item, idx) => ({
          serviceId: item.serviceId || null,
          name: item.name.trim(),
          category: item.category || null,
          description: item.description || null,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          discountType: item.discountType,
          discountValue: Number(item.discountValue),
          taxApplicable: item.taxApplicable,
          taxRate: Number(item.taxRate),
          sortOrder: idx,
        })),
        ...(requiresVersionRevision
          ? {
              createNewVersion: true,
              changeReason: changeReason.trim(),
            }
          : {}),
      };

      if (editingProposal) {
        return proposalMakerApi.updateProposal(editingProposal.id, payload);
      }
      return proposalMakerApi.createProposal(payload);
    },
    onSuccess: (saved) => {
      setValidationError(null);
      setSaveNotice(`Saved ${saved.proposalNumber} successfully.`);
      void queryClient.invalidateQueries({ queryKey: ['proposals-list'] });
      void queryClient.invalidateQueries({ queryKey: ['proposal-overview'] });
      void queryClient.invalidateQueries({
        queryKey: ['proposal-detail', saved.id],
      });
      setTimeout(() => {
        navigate('/proposal-maker/proposals');
      }, 600);
    },
    onError: (err) => {
      setValidationError(
        extractApiErrorMessage(err, 'Failed to save proposal to server.')
      );
    },
  });

  const handleSave = () => {
    if (!title.trim()) {
      setValidationError('Proposal title is required.');
      setActiveStep('basic');
      return;
    }
    if (!clientName.trim()) {
      setValidationError('Client / company name is required.');
      setActiveStep('basic');
      return;
    }
    if (validUntil && proposalDate && validUntil < proposalDate) {
      setValidationError('Valid until date must be on or after proposal date.');
      setActiveStep('basic');
      return;
    }
    if (requiresVersionRevision && changeReason.trim().length < 3) {
      setValidationError(
        'Enter a change reason (minimum 3 characters) before saving a revised version.'
      );
      return;
    }
    if (items.length === 0) {
      setValidationError('Add at least one service or custom line item.');
      setActiveStep('services');
      return;
    }
    if (items.some((item) => !item.name.trim())) {
      setValidationError('Every service item must have a service name.');
      setActiveStep('services');
      return;
    }
    for (const item of items) {
      const itemError = validateProposalLineItem(item, item.name.trim() || 'Line item');
      if (itemError) {
        setValidationError(itemError);
        setActiveStep('services');
        return;
      }
    }
    if (totals.overflowError) {
      setValidationError(totals.overflowError);
      setActiveStep('services');
      return;
    }
    setValidationError(null);
    saveMutation.mutate();
  };

  const previewSnapshot: ProposalRecord = {
    id: editingProposal?.id || 'preview',
    proposalNumber:
      editingProposal?.proposalNumber ||
      `${settings?.numberingPrefix || 'AV-PROP'}-${new Date().getFullYear()}-AUTO`,
    title: title.trim() || 'Untitled Commercial Proposal',
    clientName: clientName.trim() || 'Prospective Client',
    contactPerson: contactPerson.trim() || null,
    clientEmail: clientEmail.trim() || null,
    clientPhone: clientPhone.trim() || null,
    clientAddress: clientAddress.trim() || null,
    leadId: leadId || null,
    proposalDate,
    validUntil,
    status: editingProposal?.status || 'draft',
    subtotal: totals.subtotal,
    totalDiscount: totals.totalDiscount,
    totalTax: totals.totalTax,
    grandTotal: totals.grandTotal,
    currency: 'INR',
    executiveSummary,
    clientRequirements,
    scopeOfWork,
    deliverables,
    timeline,
    paymentTerms,
    termsAndConditions,
    currentVersion: editingProposal?.currentVersion || 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lineItems: items,
  };

  if (loadingEdit) {
    return (
      <Card padding="lg">
        <LoadingState label="Loading proposal for editing..." />
      </Card>
    );
  }

  if (loadEditError) {
    return (
      <ProposalErrorBanner
        message={extractApiErrorMessage(
          loadEditError,
          'Unable to load the requested proposal.'
        )}
        onRetry={() => navigate('/proposal-maker/proposals')}
      />
    );
  }

  return (
    <div className="space-y-5">
      {requiresVersionRevision && (
        <div className="px-4 py-3 rounded-xl bg-[#FFFBEB] dark:bg-[#D97706]/10 border border-[#FDE68A] dark:border-[#D97706]/30 text-xs text-[#92400E] dark:text-[#FBBF24] space-y-2">
          <p className="font-semibold">
            This proposal was already sent (v{editingProposal?.currentVersion}). Saving changes will snapshot version {editingProposal?.currentVersion} and create version {(editingProposal?.currentVersion || 1) + 1} as a Draft.
          </p>
          <input
            type="text"
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            placeholder="Reason for revision (required, minimum 3 characters)..."
            className={inputBaseClass}
          />
        </div>
      )}

      {/* Step / Section Bar */}
      <Card padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STEP_LABELS.map((step) => {
            const active = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`inline-flex items-center gap-2 h-9 px-3 rounded-[8px] text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#FFF1E8] text-[#EA580C] border-[#FFC299]/70 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30'
                    : 'bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] border-[#E5E5E3] dark:border-[#343B46]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    active ? 'bg-[#EA580C] text-white' : 'bg-white dark:bg-[#20252E]'
                  }`}
                >
                  {step.num}
                </span>
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-[#EA580C]" />
            <select
              value={selectedTemplateId}
              onChange={(e) => applyTemplate(e.target.value)}
              aria-label="Load from template"
              className="h-9 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-xs font-medium"
            >
              <option value="">Load Template (Optional)</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
          <Badge tone="orange">{previewSnapshot.proposalNumber}</Badge>
        </div>
      </Card>

      {validationError && <ProposalErrorBanner message={validationError} />}
      {saveNotice && <ProposalSuccessBanner message={saveNotice} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          {activeStep === 'basic' && (
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                    Section A · Basic Information
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                    Proposal numbers are assigned atomically by the server upon saving.
                  </p>
                </div>
                <Badge tone="neutral">{previewSnapshot.proposalNumber}</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Field label="Proposal Title" required>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., MSME Registration & Startup Compliance Package"
                      className={inputBaseClass}
                    />
                  </Field>
                </div>

                <Field label="Select Existing CRM Lead">
                  <select
                    value={leadId}
                    onChange={(e) => handleLeadSelect(e.target.value)}
                    className={inputBaseClass}
                  >
                    <option value="">-- Optional: Link CRM Lead --</option>
                    {(crmLeads as any[]).map((lead) => (
                      <option key={lead._id || lead.id} value={lead._id || lead.id}>
                        {lead.name} {lead.company ? `(${lead.company})` : ''} • {lead.phone || ''}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Assigned Salesperson">
                  <select
                    value={assignedSalespersonId}
                    onChange={(e) => setAssignedSalespersonId(e.target.value)}
                    className={inputBaseClass}
                  >
                    <option value="">-- Current User --</option>
                    {(crmReps as any[]).map((rep) => {
                      const u = rep.user || rep;
                      const id = u.id || u._id;
                      const baseLabel =
                        `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
                        u.name ||
                        u.email ||
                        'Team Member';
                      const label = rep.role ? `${baseLabel} (${rep.role})` : baseLabel;
                      return (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </Field>

                <Field label="Client / Company Name" required>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Apex Technologies Pvt. Ltd."
                    className={inputBaseClass}
                  />
                </Field>

                <Field label="Contact Person">
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g., Rahul Sharma"
                    className={inputBaseClass}
                  />
                </Field>

                <Field label="Email">
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@company.com"
                    className={inputBaseClass}
                  />
                </Field>

                <Field label="Phone">
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className={inputBaseClass}
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field label="Client Address / Location">
                    <input
                      type="text"
                      value={clientAddress}
                      onChange={(e) => setClientAddress(e.target.value)}
                      placeholder="City, State"
                      className={inputBaseClass}
                    />
                  </Field>
                </div>

                <Field label="Proposal Date">
                  <input
                    type="date"
                    value={proposalDate}
                    onChange={(e) => setProposalDate(e.target.value)}
                    className={inputBaseClass}
                  />
                </Field>

                <Field label="Expiry Date (Valid Until)">
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className={inputBaseClass}
                  />
                </Field>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveStep('services')}
                >
                  Next: Services &amp; Pricing →
                </Button>
              </div>
            </Card>
          )}

          {activeStep === 'services' && (
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                    Section B · Services &amp; Commercials
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                    Live client preview — all totals are authoritatively recalculated on the server.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={catalogPickId}
                    onChange={(e) => {
                      if (e.target.value) addCatalogService(e.target.value);
                    }}
                    aria-label="Add service from catalogue"
                    className="h-8 px-2.5 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-xs font-medium"
                  >
                    <option value="">+ Add from Catalogue...</option>
                    {activeCatalogServices.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {srv.name} ({formatInr(srv.defaultPrice)})
                      </option>
                    ))}
                  </select>

                  <Button
                    variant="soft-orange"
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={addCustomService}
                  >
                    Add Custom Service
                  </Button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#E5E5E3] dark:border-[#343B46] space-y-3">
                  <PackagePlus className="h-7 w-7 mx-auto text-[#EA580C]" />
                  <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    No services added yet
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7]/60 dark:bg-[#171B22]/60 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                          Item #{idx + 1}
                          {item.category ? ` • ${item.category}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((it) => it.id !== item.id))
                          }
                          className="p-1 rounded-md text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Field label="Service Name" required>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              updateLineItem(item.id, { name: e.target.value })
                            }
                            className={inputBaseClass}
                          />
                        </Field>
                        <Field label="Description">
                          <input
                            type="text"
                            value={item.description || ''}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                description: e.target.value,
                              })
                            }
                            className={inputBaseClass}
                          />
                        </Field>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                        <Field label="Qty">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                quantity: Number(e.target.value),
                              })
                            }
                            className={inputBaseClass}
                          />
                        </Field>
                        <Field label="Unit Price (₹)">
                          <input
                            type="number"
                            min={0}
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                unitPrice: Number(e.target.value),
                              })
                            }
                            className={inputBaseClass}
                          />
                        </Field>
                        <Field label="Disc. Type">
                          <select
                            value={item.discountType}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                discountType: e.target.value as DiscountType,
                              })
                            }
                            className={inputBaseClass}
                          >
                            <option value="percentage">%</option>
                            <option value="fixed">₹ Fixed</option>
                          </select>
                        </Field>
                        <Field label="Discount">
                          <input
                            type="number"
                            min={0}
                            value={item.discountValue}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                discountValue: Number(e.target.value),
                              })
                            }
                            className={inputBaseClass}
                          />
                        </Field>
                        <Field label="GST %">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={item.taxApplicable}
                              onChange={(e) =>
                                updateLineItem(item.id, {
                                  taxApplicable: e.target.checked,
                                  taxRate: e.target.checked
                                    ? item.taxRate || settings?.defaultTaxRate || 18
                                    : 0,
                                })
                              }
                              className="h-4 w-4 accent-[#EA580C]"
                            />
                            <input
                              type="number"
                              min={0}
                              max={28}
                              disabled={!item.taxApplicable}
                              value={item.taxRate}
                              onChange={(e) =>
                                updateLineItem(item.id, {
                                  taxRate: Number(e.target.value),
                                })
                              }
                              className={inputBaseClass}
                            />
                          </div>
                        </Field>
                        <div className="text-right pb-1.5">
                          <p className="text-[10px] text-[#667085]">Line Total</p>
                          <p className="text-xs font-bold tabular-nums">
                            {formatInr(item.lineTotal)}
                          </p>
                        </div>
                      </div>
                      {validateProposalLineItem(item, item.name.trim() || 'Line item') && (
                        <p className="text-[11px] font-medium text-[#DC2626]">
                          {validateProposalLineItem(item, item.name.trim() || 'Line item')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveStep('basic')}
                >
                  ← Back: Basic Info
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveStep('content')}
                >
                  Next: Proposal Content →
                </Button>
              </div>
            </Card>
          )}

          {activeStep === 'content' && (
            <Card padding="lg" className="space-y-4">
              <div className="border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
                <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                  Section C · Proposal Content
                </h3>
              </div>

              <div className="space-y-4">
                <Field label="Executive Summary">
                  <textarea
                    rows={3}
                    value={executiveSummary}
                    onChange={(e) => setExecutiveSummary(e.target.value)}
                    className={textareaBaseClass}
                  />
                </Field>
                <Field label="Client Requirements">
                  <textarea
                    rows={3}
                    value={clientRequirements}
                    onChange={(e) => setClientRequirements(e.target.value)}
                    className={textareaBaseClass}
                  />
                </Field>
                <Field label="Scope of Work">
                  <textarea
                    rows={3}
                    value={scopeOfWork}
                    onChange={(e) => setScopeOfWork(e.target.value)}
                    className={textareaBaseClass}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Deliverables">
                    <textarea
                      rows={3}
                      value={deliverables}
                      onChange={(e) => setDeliverables(e.target.value)}
                      className={textareaBaseClass}
                    />
                  </Field>
                  <Field label="Timeline">
                    <textarea
                      rows={3}
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className={textareaBaseClass}
                    />
                  </Field>
                </div>
                <Field label="Payment Terms">
                  <textarea
                    rows={2}
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className={textareaBaseClass}
                  />
                </Field>
                <Field label="Terms and Conditions">
                  <textarea
                    rows={4}
                    value={termsAndConditions}
                    onChange={(e) => setTermsAndConditions(e.target.value)}
                    className={textareaBaseClass}
                  />
                </Field>
              </div>

              <div className="flex justify-start pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveStep('services')}
                >
                  ← Back: Services &amp; Pricing
                </Button>
              </div>
            </Card>
          )}
        </div>

        {/* Summary & Section D */}
        <div>
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#EA580C]" />
                <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                  Commercial Summary
                </h3>
              </div>
              <Badge tone="neutral">{items.length} items</Badge>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#667085]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {formatInr(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#667085]">
                <span>Total Discount ({totals.effectiveDiscountPercent}%)</span>
                <span className="font-semibold text-[#16A34A] tabular-nums">
                  -{formatInr(totals.totalDiscount)}
                </span>
              </div>
              <div className="flex justify-between text-[#667085]">
                <span>Taxable Amount</span>
                <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {formatInr(totals.taxableAmount)}
                </span>
              </div>
              <div className="flex justify-between text-[#667085]">
                <span>Total Tax / GST</span>
                <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {formatInr(totals.totalTax)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#EA580C] pt-2.5 border-t border-[#E5E5E3] dark:border-[#343B46]">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatInr(totals.grandTotal)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5E5E3] dark:border-[#343B46] space-y-2">
              <Button
                variant="primary"
                size="md"
                className="w-full"
                loading={saveMutation.isPending}
                icon={<Save className="h-3.5 w-3.5" />}
                onClick={handleSave}
              >
                {requiresVersionRevision
                  ? 'Save as New Version (Draft)'
                  : editingProposal
                    ? 'Save Draft Changes'
                    : 'Save as Draft'}
              </Button>
              <Button
                variant="graphite"
                size="md"
                className="w-full"
                icon={<Eye className="h-3.5 w-3.5" />}
                onClick={() => setPreviewOpen(true)}
              >
                Preview Proposal
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                icon={<X className="h-3.5 w-3.5" />}
                onClick={() => navigate('/proposal-maker/proposals')}
              >
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <ProposalPreviewModal
        proposal={previewOpen ? previewSnapshot : null}
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        persisted={false}
      />
    </div>
  );
};
