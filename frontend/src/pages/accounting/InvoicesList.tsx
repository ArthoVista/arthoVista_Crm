import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Plus, Search, FileText, IndianRupee, ChevronRight } from 'lucide-react';
import { Badge, Card, EmptyState, LoadingState, PageHeader } from '../../components/ui';

export const InvoicesList: React.FC = () => {
  const { user, organizations, activeOrganizationId } = useAuthStore();
  const activeOrg =
    organizations.find((org) => org.id === activeOrganizationId) || organizations[0];
  const activeRole =
    activeOrg?.role ||
    (['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(
      user?.email || ''
    )
      ? 'Admin'
      : 'Sale Executive');
  const isAdmin =
    ['Admin', 'Super Admin'].includes(activeRole) ||
    ['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(
      user?.email || ''
    );
  const isManager = isAdmin || activeRole === 'Manager';
  const isFinance = activeRole === 'Finance' || activeRole?.toLowerCase().includes('finance');
  const isOperation =
    ['Operation', 'Operations'].includes(activeRole) ||
    activeRole?.toLowerCase().includes('operat');
  const isSaleEmployee =
    activeRole === 'Sale Executive' ||
    activeRole === 'Sales Executive' ||
    activeRole === 'Employee';
  const hasInvoiceAccess =
    !isSaleEmployee && (isAdmin || isManager || isFinance || isOperation);

  if (!hasInvoiceAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const { data: invoices, isLoading, isError } = useQuery({
    queryKey: ['invoices', statusFilter],
    queryFn: async () => {
      const response = await api.get('/invoices', {
        params: { status: statusFilter || undefined },
      });
      return response.data.data;
    },
  });

  const calculateFinancialMetrics = () => {
    if (!invoices || !Array.isArray(invoices) || invoices.length === 0) {
      return { totalInvoiced: 0, totalPaid: 0, outstanding: 0 };
    }
    return invoices.reduce(
      (acc: any, inv: any) => {
        if (inv.status !== 'void') {
          acc.totalInvoiced += Number(inv.totalAmount) || 0;
          const paidAmt = Array.isArray(inv.payments)
            ? inv.payments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0)
            : Number(inv.amountPaid) || 0;
          acc.totalPaid += paidAmt;
        }
        return acc;
      },
      { totalInvoiced: 0, totalPaid: 0 }
    );
  };

  const metrics = calculateFinancialMetrics();
  const outstanding = metrics.totalInvoiced - metrics.totalPaid;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge tone="success">Paid</Badge>;
      case 'sent':
        return <Badge tone="info">Sent</Badge>;
      case 'partial':
        return <Badge tone="orange">Partial</Badge>;
      case 'void':
        return <Badge tone="danger">Void</Badge>;
      default:
        return <Badge tone="neutral">Draft</Badge>;
    }
  };

  const getPaymentDetails = (inv: any) => {
    const totalPaid = Array.isArray(inv.payments)
      ? inv.payments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0)
      : Number(inv.amountPaid) || 0;
    return {
      paid: totalPaid,
      balance:
        inv.outstandingBalance !== undefined
          ? inv.outstandingBalance
          : Math.max(0, (Number(inv.totalAmount) || 0) - totalPaid),
    };
  };

  const filteredInvoices =
    invoices?.filter((inv: any) => {
      if (!search) return true;
      const term = search.toLowerCase();
      return (
        inv.invoiceId.toLowerCase().includes(term) ||
        inv.customerId?.name.toLowerCase().includes(term) ||
        inv.customerId?.companyName?.toLowerCase().includes(term)
      );
    }) || [];

  return (
    <div className="max-w-[1400px] mx-auto space-y-5 pb-8">
      <PageHeader
        title="Invoicing Ledger"
        subtitle="Manage client tax invoices, collections, and outstanding receivables."
        badge="Billing"
        icon={<IndianRupee className="h-4 w-4" />}
        actions={
          <Link
            to="/accounting/invoices/new"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Invoice</span>
          </Link>
        }
      />

      {/* Unified Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Total Sales Invoiced
          </span>
          <div className="flex items-center text-2xl font-bold text-[#20252E] dark:text-[#F8F8F7] mt-2 tabular-nums">
            <IndianRupee className="h-4 w-4 mr-0.5 text-[#667085]" />
            <span>{metrics.totalInvoiced.toLocaleString('en-IN')}</span>
          </div>
        </Card>

        <Card padding="md">
          <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Collected Revenue
          </span>
          <div className="flex items-center text-2xl font-bold text-[#16A34A] dark:text-[#4ADE80] mt-2 tabular-nums">
            <IndianRupee className="h-4 w-4 mr-0.5" />
            <span>{metrics.totalPaid.toLocaleString('en-IN')}</span>
          </div>
        </Card>

        <Card padding="md">
          <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Outstanding Receivables
          </span>
          <div className="flex items-center text-2xl font-bold text-[#EA580C] dark:text-[#FB923C] mt-2 tabular-nums">
            <IndianRupee className="h-4 w-4 mr-0.5" />
            <span>{outstanding.toLocaleString('en-IN')}</span>
          </div>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <div className="flex flex-wrap gap-1 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-1 rounded-[10px]">
          {[
            { id: '', name: 'All Invoices' },
            { id: 'draft', name: 'Drafts' },
            { id: 'sent', name: 'Sent' },
            { id: 'partial', name: 'Partial' },
            { id: 'paid', name: 'Paid' },
            { id: 'void', name: 'Void' },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStatusFilter(pill.id)}
              className={`h-8 px-3 rounded-[7px] text-xs font-semibold transition-colors ${
                statusFilter === pill.id
                  ? 'bg-[#20252E] text-white dark:bg-[#EA580C] dark:text-white'
                  : 'text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#272D37]'
              }`}
            >
              {pill.name}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#98A2B3]" />
          <input
            type="text"
            placeholder="Search invoice ID or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-4 border border-[#E5E5E3] dark:border-[#343B46] rounded-[8px] bg-white dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] text-xs outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C]"
          />
        </div>
      </div>

      {/* Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] text-[11px] font-semibold uppercase tracking-wider border-b border-[#E5E5E3] dark:border-[#343B46]">
                <th className="py-3 px-5">Invoice ID</th>
                <th className="py-3 px-4">Client / Account</th>
                <th className="py-3 px-4">Billing Date</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Total (₹)</th>
                <th className="py-3 px-4">Paid (₹)</th>
                <th className="py-3 px-4">Balance (₹)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
              {isLoading ? (
                <tr>
                  <td colSpan={9}>
                    <LoadingState label="Loading billing ledger..." />
                  </td>
                </tr>
              ) : isError || filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      icon={<FileText className="h-5 w-5" />}
                      title="No Invoices Found"
                      description="Create a new invoice to start client billing."
                    />
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv: any) => {
                  const pay = getPaymentDetails(inv);
                  return (
                    <tr
                      key={inv._id}
                      className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                    >
                      <td className="py-3 px-5 font-mono font-semibold text-[#EA580C] dark:text-[#FB923C]">
                        {inv.invoiceId}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                          {inv.customerId?.name}
                        </div>
                        <div className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                          {inv.customerId?.companyName || 'Individual'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#667085] dark:text-[#98A2B3] tabular-nums">
                        {new Date(inv.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-[#667085] dark:text-[#98A2B3] tabular-nums">
                        {new Date(inv.dueDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                        ₹{inv.totalAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-[#16A34A] dark:text-[#4ADE80] font-semibold tabular-nums">
                        ₹{pay.paid.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-[#EA580C] dark:text-[#FB923C] font-semibold tabular-nums">
                        ₹{pay.balance.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(inv.status)}</td>
                      <td className="py-3 px-5 text-right">
                        <Link
                          to={`/accounting/invoices/${inv._id}`}
                          className="text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] font-semibold inline-flex items-center gap-0.5"
                        >
                          <span>Manage</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
