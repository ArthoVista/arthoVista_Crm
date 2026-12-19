import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Package, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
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
  ProposalSuccessBanner,
  ProposalTableSkeleton,
} from '../components/ProposalStateFeedback';
import {
  SEED_SERVICE_CATALOG,
  SERVICE_CATEGORIES,
} from '../data/mockProposalData';
import type { ServiceCatalogItem, ServiceCategory } from '../types/proposal.types';
import { formatInr } from '../utils/proposalCalculations';

export const ServicesPricingPage: React.FC = () => {
  const queryClient = useQueryClient();

  const {
    data: services = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['proposal-services'],
    queryFn: () => proposalMakerApi.listServices(),
    retry: 1,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>(
    'all'
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceCatalogItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<ServiceCatalogItem | null>(
    null
  );

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ServiceCategory>(SERVICE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [defaultPrice, setDefaultPrice] = useState<number>(2500);
  const [taxApplicable, setTaxApplicable] = useState<boolean>(true);
  const [defaultTaxRate, setDefaultTaxRate] = useState<number>(18);
  const [isActive, setIsActive] = useState<boolean>(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredServices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter && s.category !== categoryFilter) return false;
      if (statusFilter === 'active' && !s.isActive) return false;
      if (statusFilter === 'inactive' && s.isActive) return false;
      if (term) {
        const match =
          s.name.toLowerCase().includes(term) ||
          s.category.toLowerCase().includes(term) ||
          (s.description || '').toLowerCase().includes(term);
        if (!match) return false;
      }
      return true;
    });
  }, [services, search, categoryFilter, statusFilter]);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['proposal-services'] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        category,
        description: description.trim() || null,
        defaultPrice: Number(defaultPrice) || 0,
        taxApplicable,
        defaultTaxRate: taxApplicable ? Number(defaultTaxRate) || 0 : 0,
        isActive,
      };
      if (editingService) {
        return proposalMakerApi.updateService(editingService.id, payload);
      }
      return proposalMakerApi.createService(payload);
    },
    onSuccess: (saved) => {
      setFormError(null);
      setNotice(`Saved service "${saved.name}".`);
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, 'Failed to save service.'));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (srv: ServiceCatalogItem) =>
      proposalMakerApi.updateService(srv.id, { isActive: !srv.isActive }),
    onSuccess: () => invalidate(),
    onError: (err) =>
      setActionError(extractApiErrorMessage(err, 'Failed to toggle status.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => proposalMakerApi.deleteService(id),
    onSuccess: () => {
      setNotice(`Deleted service "${deleteTarget?.name || ''}".`);
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Failed to delete service.'));
      setDeleteTarget(null);
    },
  });

  const importStartersMutation = useMutation({
    mutationFn: async () => {
      for (const srv of SEED_SERVICE_CATALOG) {
        await proposalMakerApi.createService({
          name: srv.name,
          category: srv.category,
          description: srv.description,
          defaultPrice: srv.defaultPrice,
          taxApplicable: srv.gstApplicable,
          defaultTaxRate: srv.gstRate,
          isActive: srv.isActive,
        });
      }
    },
    onSuccess: () => {
      setNotice('Imported configurable starter service catalogue.');
      invalidate();
    },
    onError: (err) =>
      setActionError(
        extractApiErrorMessage(err, 'Failed to import starter services.')
      ),
  });

  const openAddModal = () => {
    setEditingService(null);
    setName('');
    setCategory(SERVICE_CATEGORIES[0]);
    setDescription('');
    setDefaultPrice(2500);
    setTaxApplicable(true);
    setDefaultTaxRate(18);
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (srv: ServiceCatalogItem) => {
    setEditingService(srv);
    setName(srv.name);
    setCategory(srv.category as ServiceCategory);
    setDescription(srv.description || '');
    setDefaultPrice(srv.defaultPrice);
    setTaxApplicable(srv.taxApplicable);
    setDefaultTaxRate(srv.defaultTaxRate);
    setIsActive(srv.isActive);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setFormError('Service name is required.');
      return;
    }
    if (defaultPrice < 0 || !Number.isFinite(defaultPrice)) {
      setFormError('Default price must be non-negative.');
      return;
    }
    saveMutation.mutate();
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

      <Card padding="md" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Service Catalogue &amp; Pricing
            </h3>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
              Organization-scoped services with default pricing and GST rates. Historical proposal items preserve their saved snapshot prices.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={openAddModal}
          >
            Add Service
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-[#98A2B3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search service name or description..."
              className={`${inputBaseClass} pl-8`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className={inputBaseClass}
          >
            <option value="">All Service Categories</option>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
            }
            aria-label="Filter by status"
            className={inputBaseClass}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </Card>

      <Card padding="md">
        {isLoading ? (
          <ProposalTableSkeleton rows={5} />
        ) : error ? (
          <ProposalErrorBanner
            message={extractApiErrorMessage(error, 'Failed to load service catalogue.')}
            onRetry={() => void refetch()}
          />
        ) : filteredServices.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="No services found"
            description="Add a service to your organization catalogue or import sample starter services."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {services.length === 0 && (
                  <Button
                    variant="soft-orange"
                    size="sm"
                    loading={importStartersMutation.isPending}
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => importStartersMutation.mutate()}
                  >
                    Import Starter Services
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  onClick={openAddModal}
                >
                  Add Service
                </Button>
              </div>
            }
          />
        ) : (
          <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
            <table className="w-full text-left text-xs text-[#667085] dark:text-[#98A2B3]">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[11px] uppercase tracking-wider font-semibold border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  <th className="py-3 px-4">Service Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Default Price</th>
                  <th className="py-3 px-4">GST Applicability</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {filteredServices.map((srv) => (
                  <tr
                    key={srv.id}
                    className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                      {srv.name}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <Badge tone="orange">{srv.category}</Badge>
                    </td>
                    <td className="py-3 px-4 max-w-[300px]">
                      <p className="line-clamp-2">{srv.description || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums whitespace-nowrap">
                      {formatInr(srv.defaultPrice)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {srv.taxApplicable ? (
                        <Badge tone="info">GST {srv.defaultTaxRate}%</Badge>
                      ) : (
                        <Badge tone="neutral">Exempt</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={toggleMutation.isPending}
                        onClick={() => toggleMutation.mutate(srv)}
                        title="Toggle active status"
                      >
                        <Badge tone={srv.isActive ? 'success' : 'neutral'} dot>
                          {srv.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Edit3 className="h-3.5 w-3.5" />}
                          onClick={() => openEditModal(srv)}
                        >
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(srv)}
                          className="p-2 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                          title="Delete service"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingService ? 'Edit Service' : 'Add Service to Catalogue'}
        maxWidth="lg"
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
              onClick={handleSave}
            >
              {editingService ? 'Save Changes' : 'Add Service'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          {formError && <ProposalErrorBanner message={formError} />}

          <Field label="Service Name" required>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputBaseClass}
            />
          </Field>

          <Field label="Category" required>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ServiceCategory)}
              className={inputBaseClass}
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Description">
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={textareaBaseClass}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Default Price (₹)" required>
              <input
                type="number"
                min={0}
                value={defaultPrice}
                onChange={(e) => setDefaultPrice(Number(e.target.value))}
                className={inputBaseClass}
              />
            </Field>
            <Field label="GST Applicable">
              <select
                value={taxApplicable ? 'yes' : 'no'}
                onChange={(e) => setTaxApplicable(e.target.value === 'yes')}
                className={inputBaseClass}
              >
                <option value="yes">Applicable</option>
                <option value="no">Exempt (0%)</option>
              </select>
            </Field>
            <Field label="GST Rate (%)">
              <input
                type="number"
                min={0}
                max={28}
                disabled={!taxApplicable}
                value={taxApplicable ? defaultTaxRate : 0}
                onChange={(e) => setDefaultTaxRate(Number(e.target.value))}
                className={inputBaseClass}
              />
            </Field>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#EA580C]"
            />
            <span>Active (visible in Create Proposal picker)</span>
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Service?"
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
          Historical proposal line items keep their own saved pricing and description even if this service is deleted.
        </p>
      </Modal>
    </div>
  );
};
