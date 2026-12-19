import { api } from '../../../services/api';

/**
 * Explicit production API client for Phase 6 extended Proposal Maker endpoints.
 * NEVER silently falls back to browser Demo Mode stores when the backend fails
 * or migrations are not yet applied.
 */
export const proposalPhase6Api = {
  async createShareLink(
    proposalId: string,
    payload: { versionNumber?: number; expiresInDays?: number } = {}
  ) {
    const res = await api.post(`/proposals/${proposalId}/share-links`, payload);
    return res.data.data;
  },

  async revokeShareLink(linkId: string) {
    const res = await api.delete(`/proposals/share-links/${linkId}`);
    return res.data.data;
  },

  async getPublicProposal(rawToken: string) {
    const res = await api.get(`/public/proposals/${encodeURIComponent(rawToken)}`);
    return res.data.data;
  },

  async downloadVersionPdf(proposalId: string, versionId: string): Promise<Blob> {
    const res = await api.get(`/proposals/${proposalId}/versions/${versionId}/pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },

  async dispatchMessage(
    proposalId: string,
    payload: {
      channel: 'email' | 'whatsapp';
      recipient: string;
      subject?: string;
      message: string;
      idempotencyKey: string;
    }
  ) {
    const res = await api.post(`/proposals/${proposalId}/dispatch`, payload);
    return res.data.data;
  },

  async listFollowUps(params: { status?: string; proposalId?: string } = {}) {
    const res = await api.get('/proposal-follow-ups', { params });
    return res.data.data;
  },

  async createFollowUp(payload: {
    proposalId: string;
    assignedToId?: string;
    dueDate: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    notes: string;
  }) {
    const res = await api.post('/proposal-follow-ups', payload);
    return res.data.data;
  },

  async updateFollowUp(
    id: string,
    payload: {
      dueDate?: string;
      priority?: 'low' | 'medium' | 'high' | 'urgent';
      status?: 'pending' | 'completed' | 'cancelled';
      notes?: string;
      assignedToId?: string;
    }
  ) {
    const res = await api.patch(`/proposal-follow-ups/${id}`, payload);
    return res.data.data;
  },

  async upsertNegotiation(
    proposalId: string,
    payload: {
      status: 'open' | 'awaiting_client' | 'agreed' | 'closed';
      clientRequestedAmount: number;
      proposedDiscountPercent: number;
      revisedAmount: number;
      reason?: string;
      notes?: string;
      historyEntry?: {
        type:
          | 'client_feedback'
          | 'discount_discussion'
          | 'scope_change'
          | 'pricing_revision'
          | 'final_decision';
        note: string;
        amountSnapshot?: number;
      };
    }
  ) {
    const res = await api.put(`/proposals/${proposalId}/negotiation`, payload);
    return res.data.data;
  },

  async listNotifications(category?: string) {
    const res = await api.get('/proposal-notifications', {
      params: category && category !== 'all' ? { category } : undefined,
    });
    return res.data.data;
  },

  async markNotificationRead(id: string) {
    const res = await api.patch(`/proposal-notifications/${id}/read`, {});
    return res.data.data;
  },

  async getAnalytics(params: { dateFrom?: string; dateTo?: string } = {}) {
    const res = await api.get('/proposals/analytics', { params });
    return res.data.data;
  },
};
