import { api } from '../../../services/api';
import type {
  ApprovalRequestRecord,
  ProposalMakerSettings,
  ProposalOverviewData,
  ProposalRecord,
  ProposalStatus,
  ProposalTemplate,
  ProposalVersionRecord,
  ServiceCatalogItem,
} from '../types/proposal.types';

export interface ListProposalsParams {
  search?: string;
  status?: ProposalStatus | 'all';
  salespersonId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface ListProposalsResponse {
  proposals: ProposalRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export function extractApiErrorMessage(err: any, fallback = 'Request failed.'): string {
  const data = err?.response?.data;
  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map((e: any) => e.message).join(' • ');
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export const proposalMakerApi = {
  // Overview & Proposals
  async getOverview(): Promise<ProposalOverviewData> {
    const res = await api.get('/proposals/overview');
    return res.data.data;
  },

  async listProposals(params: ListProposalsParams = {}): Promise<ListProposalsResponse> {
    const res = await api.get('/proposals', {
      params: {
        search: params.search || undefined,
        status: params.status && params.status !== 'all' ? params.status : undefined,
        salespersonId: params.salespersonId || undefined,
        dateFrom: params.dateFrom || undefined,
        dateTo: params.dateTo || undefined,
        sortBy: params.sortBy || 'createdAt',
        sortOrder: params.sortOrder || 'desc',
        page: params.page || 1,
        limit: params.limit || 10,
      },
    });
    return res.data.data;
  },

  async getProposal(id: string): Promise<ProposalRecord> {
    const res = await api.get(`/proposals/${id}`);
    return res.data.data;
  },

  async createProposal(payload: Record<string, any>): Promise<ProposalRecord> {
    const res = await api.post('/proposals', payload);
    return res.data.data;
  },

  async updateProposal(id: string, payload: Record<string, any>): Promise<ProposalRecord> {
    const res = await api.put(`/proposals/${id}`, payload);
    return res.data.data;
  },

  async duplicateProposal(id: string): Promise<ProposalRecord> {
    const res = await api.post(`/proposals/${id}/duplicate`, {});
    return res.data.data;
  },

  async deleteProposal(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete(`/proposals/${id}`);
    return res.data.data;
  },

  async submitForApproval(
    id: string,
    payload: { reviewerId?: string | null; notes?: string } = {}
  ): Promise<{ proposal: ProposalRecord; approval: any }> {
    const res = await api.post(`/proposals/${id}/submit-approval`, payload);
    return res.data.data;
  },

  async transitionStatus(
    id: string,
    status: ProposalStatus,
    rejectionReason?: string
  ): Promise<ProposalRecord> {
    const res = await api.patch(`/proposals/${id}/status`, {
      status,
      rejectionReason,
    });
    return res.data.data;
  },

  // Versions
  async listVersions(proposalId: string): Promise<ProposalVersionRecord[]> {
    const res = await api.get(`/proposals/${proposalId}/versions`);
    return res.data.data;
  },

  async getVersion(
    proposalId: string,
    versionId: string
  ): Promise<ProposalVersionRecord> {
    const res = await api.get(`/proposals/${proposalId}/versions/${versionId}`);
    return res.data.data;
  },

  // Services
  async listServices(): Promise<ServiceCatalogItem[]> {
    const res = await api.get('/proposal-services');
    return res.data.data;
  },

  async createService(payload: Record<string, any>): Promise<ServiceCatalogItem> {
    const res = await api.post('/proposal-services', payload);
    return res.data.data;
  },

  async updateService(
    id: string,
    payload: Record<string, any>
  ): Promise<ServiceCatalogItem> {
    const res = await api.put(`/proposal-services/${id}`, payload);
    return res.data.data;
  },

  async deleteService(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete(`/proposal-services/${id}`);
    return res.data.data;
  },

  // Templates
  async listTemplates(): Promise<ProposalTemplate[]> {
    const res = await api.get('/proposal-templates');
    return res.data.data;
  },

  async createTemplate(payload: Record<string, any>): Promise<ProposalTemplate> {
    const res = await api.post('/proposal-templates', payload);
    return res.data.data;
  },

  async updateTemplate(
    id: string,
    payload: Record<string, any>
  ): Promise<ProposalTemplate> {
    const res = await api.put(`/proposal-templates/${id}`, payload);
    return res.data.data;
  },

  async deleteTemplate(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete(`/proposal-templates/${id}`);
    return res.data.data;
  },

  // Approvals
  async listApprovals(status?: string): Promise<ApprovalRequestRecord[]> {
    const res = await api.get('/proposal-approvals', {
      params: status && status !== 'all' ? { status } : undefined,
    });
    return res.data.data;
  },

  async approveRequest(
    approvalId: string,
    reviewerNotes?: string
  ): Promise<any> {
    const res = await api.post(`/proposal-approvals/${approvalId}/approve`, {
      reviewerNotes,
    });
    return res.data.data;
  },

  async rejectRequest(
    approvalId: string,
    rejectionReason: string,
    reviewerNotes?: string
  ): Promise<any> {
    const res = await api.post(`/proposal-approvals/${approvalId}/reject`, {
      rejectionReason,
      reviewerNotes,
    });
    return res.data.data;
  },

  // Settings
  async getSettings(): Promise<ProposalMakerSettings> {
    const res = await api.get('/proposal-settings');
    return res.data.data;
  },

  async updateSettings(
    payload: ProposalMakerSettings
  ): Promise<ProposalMakerSettings> {
    const res = await api.put('/proposal-settings', payload);
    return res.data.data;
  },
};
