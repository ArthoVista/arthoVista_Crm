import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  Eye,
  FilePlus2,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import {
  ProposalErrorBanner,
  ProposalSkeletonCards,
  ProposalSuccessBanner,
} from '../components/ProposalStateFeedback';
import { SEED_TEMPLATES } from '../data/mockProposalData';
import type { ProposalTemplate } from '../types/proposal.types';

export const TemplatesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: templates = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['proposal-templates'],
    queryFn: () => proposalMakerApi.listTemplates(),
    retry: 1,
  });

  const [search, setSearch] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<ProposalTemplate | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ProposalTemplate | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<ProposalTemplate | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('MSME Registration');
  const [description, setDescription] = useState('');
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [clientRequirements, setClientRequirements] = useState('');
  const [scopeOfWork, setScopeOfWork] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [timeline, setTimeline] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [defaultValidityDays, setDefaultValidityDays] = useState(15);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredTemplates = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return templates;
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(term) ||
        t.category.toLowerCase().includes(term) ||
        (t.description || '').toLowerCase().includes(term)
    );
  }, [templates, search]);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['proposal-templates'] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        category: category.trim(),
        description: description.trim() || null,
        templateContent: {
          executiveSummary,
          clientRequirements,
          scopeOfWork,
          deliverables,
          timeline,
          termsAndConditions,
        },
        defaultPaymentTerms: paymentTerms.trim() || null,
        defaultValidityDays: Number(defaultValidityDays) || 15,
        isActive: true,
      };
      if (editingTemplate) {
        return proposalMakerApi.updateTemplate(editingTemplate.id, payload);
      }
      return proposalMakerApi.createTemplate(payload);
    },
    onSuccess: (saved) => {
      setActionError(null);
      setNotice(`Saved template "${saved.name}".`);
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Failed to save template.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.deleteTemplate(id),
    onSuccess: () => {
      setActionError(null);
      setNotice(`Deleted template "${deleteTarget?.name || ''}".`);
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Failed to delete template.'));
      setDeleteTarget(null);
    },
  });

  const importStartersMutation = useMutation({
    mutationFn: async () => {
      for (const tpl of SEED_TEMPLATES) {
        await proposalMakerApi.createTemplate({
          name: tpl.name,
          category: tpl.category,
          description: tpl.description,
          templateContent: {
            executiveSummary: tpl.executiveSummary,
            clientRequirements: tpl.clientRequirements,
            scopeOfWork: tpl.scopeOfWork,
            deliverables: tpl.deliverables,
            timeline: tpl.timeline,
            termsAndConditions: tpl.termsAndConditions,
          },
          defaultPaymentTerms: tpl.paymentTerms,
          defaultValidityDays: 15,
          isActive: true,
        });
      }
    },
    onSuccess: () => {
      setActionError(null);
      setNotice('Imported 6 starter ArthoVista proposal templates.');
      invalidate();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Failed to import starter templates.')
      );
    },
  });

  const openCreate = () => {
    setEditingTemplate(null);
    setName('');
    setCategory('MSME Registration');
    setDescription('');
    setExecutiveSummary('');
    setClientRequirements('');
    setScopeOfWork('');
    setDeliverables('');
    setTimeline('');
    setPaymentTerms('');
    setTermsAndConditions('');
    setDefaultValidityDays(15);
    setActionError(null);
    setModalOpen(true);
  };

  const openEdit = (tpl: ProposalTemplate) => {
    setEditingTemplate(tpl);
    setName(tpl.name);
    setCategory(tpl.category);
    setDescription(tpl.description || '');
    const c = tpl.templateContent || {};
    setExecutiveSummary(c.executiveSummary || '');
    setClientRequirements(c.clientRequirements || '');
    setScopeOfWork(c.scopeOfWork || '');
    setDeliverables(c.deliverables || '');
    setTimeline(c.timeline || '');
    setPaymentTerms(tpl.defaultPaymentTerms || '');
    setTermsAndConditions(c.termsAndConditions || '');
    setDefaultValidityDays(tpl.defaultValidityDays || 15);
    setActionError(null);
    setModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {notice && (
        <ProposalSuccessBanner
          message={notice}
          onDismiss={() => setNotice(null)}
        />
      )}
      {actionError && (
        <ProposalErrorBanner
          message={actionError}
          onRetry={() => setActionError(null)}
        />
      )}

      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
            Proposal Templates ({filteredTemplates.length})
          </h3>
          <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
            Organization-scoped reusable blueprints stored in the database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-[#98A2B3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className={`${inputBaseClass} pl-8`}
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={openCreate}
          >
            New Template
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <ProposalSkeletonCards count={6} />
      ) : error ? (
        <ProposalErrorBanner
          message={extractApiErrorMessage(error, 'Failed to load templates.')}
          onRetry={() => void refetch()}
        />
      ) : filteredTemplates.length === 0 ? (
        <Card padding="lg">
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No templates found"
            description="Create a custom proposal template or import the 6 ArthoVista starter blueprints."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {templates.length === 0 && (
                  <Button
                    variant="soft-orange"
                    size="sm"
                    loading={importStartersMutation.isPending}
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => importStartersMutation.mutate()}
                  >
                    Import 6 Starter Templates
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={openCreate}
                >
                  Create Template
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((tpl) => (
            <Card
              key={tpl.id}
              padding="md"
              className="flex flex-col justify-between space-y-4 hover:border-[#EA580C]/50 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] border border-[#FFC299]/60 flex items-center justify-center flex-shrink-0">
                    <Layers className="h-4 w-4" />
                  </div>
                  <Badge tone="neutral">{tpl.category}</Badge>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                    {tpl.name}
                  </h4>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1 leading-relaxed">
                    {tpl.description || 'Reusable proposal blueprint'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E5E3] dark:border-[#343B46] space-y-3">
                <div className="flex items-center justify-between text-[11px] text-[#667085] dark:text-[#98A2B3]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    Updated {String(tpl.updatedAt).slice(0, 10)}
                  </span>
                  <span>Valid {tpl.defaultValidityDays}d</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => setPreviewTemplate(tpl)}
                  >
                    Preview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEdit(tpl)}
                  >
                    Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(tpl)}
                    className="p-2 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                    title="Delete template"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <Button
                    variant="primary"
                    size="sm"
                    className="ml-auto"
                    icon={<FilePlus2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      navigate(`/proposal-maker/create?templateId=${tpl.id}`)
                    }
                  >
                    Use
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <Modal
        isOpen={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={
          previewTemplate
            ? `Template Preview · ${previewTemplate.name}`
            : 'Template Preview'
        }
        subtitle={previewTemplate?.category}
        maxWidth="2xl"
        footer={
          previewTemplate && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPreviewTemplate(null)}
              >
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<FilePlus2 className="h-3.5 w-3.5" />}
                onClick={() => {
                  const id = previewTemplate.id;
                  setPreviewTemplate(null);
                  navigate(`/proposal-maker/create?templateId=${id}`);
                }}
              >
                Create Proposal from Template
              </Button>
            </>
          )
        }
      >
        {previewTemplate && (
          <div className="space-y-3 text-xs">
            {[
              {
                label: 'Executive Summary',
                value: previewTemplate.templateContent?.executiveSummary,
              },
              {
                label: 'Client Requirements',
                value: previewTemplate.templateContent?.clientRequirements,
              },
              {
                label: 'Scope of Work',
                value: previewTemplate.templateContent?.scopeOfWork,
              },
              {
                label: 'Deliverables',
                value: previewTemplate.templateContent?.deliverables,
              },
              {
                label: 'Timeline',
                value: previewTemplate.templateContent?.timeline,
              },
              {
                label: 'Default Payment Terms',
                value: previewTemplate.defaultPaymentTerms,
              },
              {
                label: 'Terms & Conditions',
                value: previewTemplate.templateContent?.termsAndConditions,
              },
            ].map((section) => (
              <div
                key={section.label}
                className="p-3.5 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                  {section.label}
                </p>
                <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                  {section.value || '—'}
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTemplate ? `Edit Template · ${editingTemplate.name}` : 'Create Template'}
        maxWidth="2xl"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveMutation.isPending}
              disabled={!name.trim() || !category.trim()}
              onClick={() => saveMutation.mutate()}
            >
              {editingTemplate ? 'Save Changes' : 'Create Template'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Template Name" required>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field label="Category" required>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field label="Validity (Days)">
              <input
                type="number"
                min={1}
                max={365}
                value={defaultValidityDays}
                onChange={(e) => setDefaultValidityDays(Number(e.target.value))}
                className={inputBaseClass}
              />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={textareaBaseClass}
            />
          </Field>
          <Field label="Executive Summary">
            <textarea
              rows={2}
              value={executiveSummary}
              onChange={(e) => setExecutiveSummary(e.target.value)}
              className={textareaBaseClass}
            />
          </Field>
          <Field label="Client Requirements">
            <textarea
              rows={2}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Deliverables">
              <textarea
                rows={2}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                className={textareaBaseClass}
              />
            </Field>
            <Field label="Timeline">
              <textarea
                rows={2}
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                className={textareaBaseClass}
              />
            </Field>
          </div>
          <Field label="Default Payment Terms">
            <textarea
              rows={2}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className={textareaBaseClass}
            />
          </Field>
          <Field label="Terms & Conditions">
            <textarea
              rows={3}
              value={termsAndConditions}
              onChange={(e) => setTermsAndConditions(e.target.value)}
              className={textareaBaseClass}
            />
          </Field>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Template?"
        subtitle={deleteTarget?.name}
        maxWidth="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
          Existing proposals created from this template will keep their own saved content.
        </p>
      </Modal>
    </div>
  );
};
