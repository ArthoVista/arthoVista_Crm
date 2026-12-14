import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { FileText, Plus, Search, Eye } from 'lucide-react';
import { Badge, Card, EmptyState, LoadingState, PageHeader } from '../../components/ui';

export const QuotationsList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState(1);

  const { data: quotationsData, isLoading } = useQuery({
    queryKey: ['quotations', statusFilter, search, page],
    queryFn: async () => {
      const res = await api.get('/quotations', {
        params: {
          status: statusFilter || undefined,
          search: search || undefined,
          page,
          limit: 25,
        },
      });
      return res.data.data;
    },
  });

  const convertMutation = useMutation({
    mutationFn: async (quoteId: string) => {
      const res = await api.post(`/quotations/${quoteId}/convert-to-invoice`, {});
      return res.data;
    },
    onSuccess: (data) => {
      alert(data.message || 'Quotation converted to Invoice!');
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      if (data.data?.invoice?._id) {
        navigate(`/accounting/invoices/${data.data.invoice._id}`);
      }
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Conversion failed.');
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge tone="neutral">Draft</Badge>;
      case 'sent':
        return <Badge tone="info">Sent</Badge>;
      case 'accepted':
        return <Badge tone="success">Accepted</Badge>;
      case 'rejected':
        return <Badge tone="danger">Rejected</Badge>;
      case 'converted':
        return <Badge tone="orange">Converted</Badge>;
      default:
        return <Badge tone="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-5 pb-8">
      <PageHeader
        title="Quotations & Deal Proposals"
        subtitle="Create client proposals, track approvals, and convert accepted quotes into invoices."
        badge="Proposals"
        icon={<FileText className="h-4 w-4" />}
        actions={
          <Link
            to="/accounting/quotations/new"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Quotation</span>
          </Link>
        }
      />

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-1 rounded-[10px]">
          {[
            { id: '', name: 'All Quotations' },
            { id: 'draft', name: 'Drafts' },
            { id: 'sent', name: 'Sent' },
            { id: 'accepted', name: 'Accepted' },
            { id: 'converted', name: 'Converted' },
            { id: 'rejected', name: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`h-8 px-3 rounded-[7px] text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[#20252E] text-white dark:bg-[#EA580C] dark:text-white'
                  : 'text-[#667085] dark:text-[#98A2B3] hover:text-[#20252E] dark:hover:text-[#F8F8F7] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#98A2B3]" />
          <input
            type="text"
            placeholder="Search quotation ID or client..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 pl-9 pr-4 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#20252E] text-xs text-[#20252E] dark:text-[#F8F8F7] outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C] transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <Card padding="md">
        {isLoading ? (
          <LoadingState label="Loading quotations..." />
        ) : !quotationsData?.quotations || quotationsData.quotations.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No Quotations Found"
            description="Create your first client proposal to get started."
            action={
              <Link
                to="/accounting/quotations/new"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Quotation</span>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
            <table className="w-full text-left text-xs text-[#667085] dark:text-[#98A2B3]">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] font-semibold text-[11px] uppercase tracking-wider border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  <th className="py-3 px-4">Quotation #</th>
                  <th className="py-3 px-4">Client / Lead</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Valid Until</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {quotationsData.quotations.map((q: any) => (
                  <tr
                    key={q._id}
                    className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#EA580C] dark:text-[#FB923C]">
                      <Link
                        to={`/accounting/quotations/${q._id || q.id}`}
                        className="hover:underline"
                      >
                        {q.quotationId ||
                          `QT-${(q._id || q.id || 'DRAFT').substring(0, 8).toUpperCase()}`}
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                        {q.leadId?.name || q.customerId?.name || 'Walk-in Client'}
                      </p>
                      <p className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                        {q.leadId?.company || q.customerId?.companyName || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4">{q.items?.length || 0} item(s)</td>
                    <td className="py-3 px-4 tabular-nums">
                      {q.date ? new Date(q.date).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {q.validUntil ? new Date(q.validUntil).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                      ₹{(Number(q.totalAmount) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(q.status)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {q.status === 'accepted' && !q.invoiceId && (
                          <button
                            onClick={() => convertMutation.mutate(q._id)}
                            disabled={convertMutation.isPending}
                            className="h-7 px-2.5 rounded-[7px] bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-[11px] transition-colors"
                          >
                            Convert to Invoice
                          </button>
                        )}
                        {q.invoiceId && (
                          <Link
                            to={`/accounting/invoices/${q.invoiceId._id || q.invoiceId}`}
                            className="px-2 py-1 rounded-md bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C] font-semibold text-[11px]"
                          >
                            Invoice #{q.invoiceId.invoiceId || 'INV'}
                          </Link>
                        )}
                        <Link
                          to={`/accounting/quotations/${q._id}`}
                          className="p-1.5 rounded-[7px] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#272D37]"
                          title="Open quotation"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
