import React, { useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { 
  ArrowLeft, Loader2, AlertCircle, Printer, CreditCard
} from 'lucide-react';
import { DocumentWatermark } from '../../components/DocumentWatermark';

export const InvoiceDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user, organizations, activeOrganizationId } = useAuthStore();
  const activeOrg = organizations.find(org => org.id === activeOrganizationId) || organizations[0];
  const activeRole = activeOrg?.role || (['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(user?.email || '') ? 'Admin' : 'Sale Executive');
  const isAdmin = ['Admin', 'Super Admin'].includes(activeRole) || ['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(user?.email || '');
  const isManager = isAdmin || activeRole === 'Manager';
  const isFinance = activeRole === 'Finance' || activeRole?.toLowerCase().includes('finance');
  const isOperation = ['Operation', 'Operations'].includes(activeRole) || activeRole?.toLowerCase().includes('operat');
  const isSaleEmployee = activeRole === 'Sale Executive' || activeRole === 'Sales Executive' || activeRole === 'Employee';
  const hasInvoiceAccess = !isSaleEmployee && (isAdmin || isManager || isFinance || isOperation);

  if (!hasInvoiceAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form payment state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'bank_transfer' | 'upi' | 'cheque' | 'card'>('upi');
  const [payReference, setPayReference] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Fetch Invoice Details
  const { data: invoice, isLoading, isError } = useQuery({
    queryKey: ['invoice', id],
    queryFn: async () => {
      const response = await api.get(`/invoices/${id}`);
      return response.data.data;
    }
  });

  // Record Payment Mutation
  const recordPaymentMutation = useMutation({
    mutationFn: async (payload: any) => {
      const response = await api.post(`/invoices/${id}/payments`, payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      setShowPaymentModal(false);
      setPayAmount('');
      setPayReference('');
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message || 'Failed to record payment.');
    }
  });

  // Update Status Mutation (Sent, Void)
  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const response = await api.put(`/invoices/${id}/status`, { status });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
    }
  });

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payAmount || Number(payAmount) <= 0) {
      setErrorMsg('Please enter a valid payment amount.');
      return;
    }
    if (!payReference.trim()) {
      setErrorMsg('Please enter a transaction reference number.');
      return;
    }

    recordPaymentMutation.mutate({
      amount: Number(payAmount),
      method: payMethod,
      reference: payReference,
      date: payDate
    });
  };

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (isError || !invoice) {
    return (
      <div className="p-6 text-center bg-white dark:bg-dark-900 border rounded-2xl">
        <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-2" />
        <h3 className="font-bold text-slate-800 dark:text-white">Invoice not found</h3>
        <p className="text-xs text-slate-500 dark:text-dark-400 mt-1">Verify that you belong to this organization workspace.</p>
        <Link to="/accounting/invoices" className="inline-block mt-4 text-xs font-semibold text-blue-600 hover:underline">Back to Invoices</Link>
      </div>
    );
  }

  const invoiceItems = Array.isArray(invoice.items) ? invoice.items : [];
  const invoicePayments = Array.isArray(invoice.payments) ? invoice.payments : [];
  const totalPaid = invoicePayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) || (Number(invoice.amountPaid) || 0);
  const remainingBalance = invoice.outstandingBalance !== undefined ? invoice.outstandingBalance : Math.max(0, (Number(invoice.totalAmount) || 0) - totalPaid);
  const cleanInvoiceNotes = (invoice.notes || '').replace(/<!--\s*OT_WORKFLOW:[\s\S]*?-->/g, '').trim();

  return (
    <div className="space-y-6">
      
      {/* Top action bar - Hidden during printing */}
      <div className="flex justify-between items-center no-print">
        <Link 
          to="/accounting/invoices" 
          className="inline-flex items-center text-xs font-semibold text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          <span>Back to Invoices</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          {invoice.status === 'draft' && (
            <button
              onClick={() => updateStatusMutation.mutate('sent')}
              disabled={updateStatusMutation.isPending}
              className="h-9 px-3.5 bg-[#20252E] hover:bg-[#343B46] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white font-semibold text-xs rounded-[8px] transition-colors"
            >
              Issue Invoice (Mark Sent)
            </button>
          )}

          {invoice.status !== 'void' && invoice.status !== 'paid' && invoice.status !== 'draft' && (
            <button
              onClick={() => setShowPaymentModal(true)}
              className="h-9 px-3.5 bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs rounded-[8px] transition-colors flex items-center space-x-1.5"
            >
              <CreditCard className="h-4 w-4" />
              <span>Record Payment</span>
            </button>
          )}

          {invoice.status !== 'void' && (
            <button
              onClick={() => {
                if (confirm('Void / Cancel this invoice? This will reverse client outstanding balance calculations.')) {
                  updateStatusMutation.mutate('void');
                }
              }}
              disabled={updateStatusMutation.isPending}
              className="h-9 px-3.5 border border-[#FECACA] text-[#DC2626] dark:border-[#DC2626]/30 hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 font-semibold text-xs rounded-[8px] transition-colors"
            >
              Void Invoice
            </button>
          )}

          <button
            onClick={handlePrint}
            className="h-9 px-3.5 bg-white hover:bg-[#F8F8F7] border border-[#E5E5E3] dark:border-[#343B46] dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] font-semibold text-xs rounded-[8px] transition-colors flex items-center space-x-1.5"
          >
            <Printer className="h-4 w-4" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Main Print Layout frame */}
      <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl p-6 sm:p-10 shadow-sm print-invoice-card max-w-4xl mx-auto relative overflow-hidden">
        {/* Executive Security & Brand Watermark */}
        <DocumentWatermark
          brandText="ArthoVista"
          subText="CORPORATE TAX INVOICE"
          documentType="invoice"
          status={invoice.status}
        />

        <div className="relative z-10 space-y-6">
          {/* Invoice Header */}
          <div className="flex justify-between items-start border-b border-slate-200 dark:border-dark-800 pb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">ArthoVista CRM</h2>
              <p className="text-[10px] text-slate-500 dark:text-dark-400 mt-1 uppercase font-bold tracking-wider">Corporate Tax Invoice</p>
            </div>
            <div className="text-right">
              <h3 className="text-xl font-mono font-black text-slate-900 dark:text-white">{invoice.invoiceId}</h3>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-dark-800 dark:text-dark-300 border border-slate-200 dark:border-dark-700">
                Status: {invoice.status}
              </span>
            </div>
          </div>

          {/* Invoice Billing Info Grid */}
          <div className="grid grid-cols-2 gap-8 text-xs leading-relaxed">
            <div className="space-y-1">
              <span className="block text-[10px] text-slate-500 dark:text-dark-400 font-bold uppercase tracking-wider">Billed To:</span>
              <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">{invoice.customerId?.name}</h4>
              {invoice.customerId?.companyName && <p className="text-slate-700 dark:text-slate-300 font-medium">{invoice.customerId.companyName}</p>}
              {invoice.customerId?.billingAddress && <p className="text-slate-600 dark:text-slate-400 max-w-xs">{invoice.customerId.billingAddress}</p>}
              {invoice.customerId?.gstin && <p className="text-[10px] font-mono text-slate-600 dark:text-slate-400 mt-1">GSTIN: {invoice.customerId.gstin}</p>}
            </div>

            <div className="text-right space-y-1.5 flex flex-col items-end justify-start">
              <div className="flex justify-between w-60 text-xs">
                <span className="text-slate-500 dark:text-dark-400 font-medium">Issue Date:</span>
                <span className="font-bold text-slate-900 dark:text-white">{new Date(invoice.date).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between w-60 text-xs">
                <span className="text-slate-500 dark:text-dark-400 font-medium">Due Date:</span>
                <span className="font-bold text-slate-900 dark:text-white">{new Date(invoice.dueDate).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between w-60 pt-2 border-t border-slate-200 dark:border-dark-800 text-xs">
                <span className="text-slate-500 dark:text-dark-400 font-bold uppercase text-[10px]">Outstanding:</span>
                <span className="font-black text-slate-900 dark:text-white">₹{remainingBalance.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Invoice Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs print:table-fixed">
              <thead>
                <tr className="bg-slate-100 dark:bg-dark-950 text-slate-700 dark:text-dark-300 text-[10px] font-bold uppercase border-b border-slate-200 dark:border-dark-800">
                  <th className="py-3 px-4 w-[40%]">Line Description</th>
                  <th className="py-3 px-4 text-center w-[10%]">Qty</th>
                  <th className="py-3 px-4 text-right w-[15%]">Rate (₹)</th>
                  <th className="py-3 px-4 text-center w-[10%]">GST (%)</th>
                  <th className="py-3 px-4 text-right w-[12%]">Tax (₹)</th>
                  <th className="py-3 px-4 text-right w-[13%]">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 dark:divide-dark-800/40">
                {invoiceItems.map((item: any, iIdx: number) => (
                  <tr key={item._id || item.id || iIdx} className="text-slate-700 dark:text-dark-300">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">{item.name}</td>
                    <td className="py-3.5 px-4 text-center text-slate-800 dark:text-slate-200">{item.quantity}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-800 dark:text-slate-200">₹{Number(item.rate).toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-center text-slate-800 dark:text-slate-200">{item.gstRate}%</td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-800 dark:text-slate-200">₹{Number(item.taxAmount).toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">₹{Number(item.total).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Breakdowns */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-4 border-t border-slate-200 dark:border-dark-800">
            <div className="space-y-1 max-w-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-400 block">Terms & Notes:</span>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 italic leading-relaxed">
                {cleanInvoiceNotes || 'Statutory filings payments are non-refundable after government application processing commences.'}
              </p>
            </div>

            <div className="w-80 space-y-2 text-xs text-slate-600 dark:text-slate-300 font-semibold ml-auto">
              <div className="flex justify-between">
                <span>Subtotal (Net Value)</span>
                <span className="text-slate-900 dark:text-white font-mono">₹{invoice.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[11px] font-normal text-slate-500 dark:text-dark-400 border-b border-slate-200 dark:border-dark-800 pb-2">
                <span>GST Tax components</span>
                <span className="font-mono">₹{invoice.taxTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-base font-black text-slate-900 dark:text-white pt-1">
                <span>Grand Total</span>
                <span className="text-primary-600 dark:text-primary-400 font-mono text-lg">₹{invoice.totalAmount.toLocaleString()}</span>
              </div>
            </div>
          </div>

        {/* Payments Received History */}
        {invoicePayments.length > 0 && (
          <div className="pt-6 border-t border-slate-150 dark:border-dark-800/80 space-y-3 no-print">
            <h4 className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Payments Log</h4>
            <div className="space-y-2">
              {invoicePayments.map((p: any, pIdx: number) => (
                <div key={p._id || p.id || pIdx} className="p-3 bg-green-50/50 border border-green-100 dark:bg-green-950/20 dark:border-green-900/30 rounded-xl flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-green-800 dark:text-green-400">₹{p.amount.toLocaleString()}</span>
                    <p className="text-[10px] text-slate-450 font-mono">Ref: {p.reference} ({p.method.toUpperCase()})</p>
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(p.date).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Record Payment modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs animate-fade-in" onClick={() => setShowPaymentModal(false)}></div>
          <div className="relative bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-6 animate-scale-up">
            <div className="pb-3 border-b border-slate-100 dark:border-dark-800 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Record Invoice Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-slate-400">X</button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 dark:bg-red-950/20 dark:border-red-900/50 rounded-xl flex items-start space-x-2 text-red-700 dark:text-red-400 text-xs">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form id="record-payment-form" onSubmit={handleRecordPayment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-1">
                  Payment amount (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  name="amount"
                  type="number"
                  required
                  max={remainingBalance}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`Max: ₹${remainingBalance.toLocaleString()}`}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-dark-800 rounded-lg bg-slate-50 dark:bg-dark-950 text-slate-950 dark:text-white outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-1">
                    Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e: any) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-dark-800 rounded-lg bg-slate-50 dark:bg-dark-950 text-slate-950 dark:text-white outline-none cursor-pointer"
                  >
                    <option value="upi">UPI / GPay</option>
                    <option value="bank_transfer">Bank NEFT/RTGS</option>
                    <option value="cash">Cash Payment</option>
                    <option value="cheque">Bank Cheque</option>
                    <option value="card">Credit/Debit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-dark-800 rounded-lg bg-slate-50 dark:bg-dark-950 text-slate-700 dark:text-dark-200 outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-1">
                  Transaction Reference <span className="text-red-500">*</span>
                </label>
                <input
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  required
                  placeholder="E.g. Bank UTIB0001 / UPI Txn ID"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-dark-800 rounded-lg bg-slate-50 dark:bg-dark-950 text-slate-950 dark:text-white outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            </form>

            <div className="flex justify-end space-x-3 border-t border-slate-100 dark:border-dark-800 pt-4">
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="px-4 py-2 border border-slate-200 dark:border-dark-800 text-slate-700 dark:text-dark-300 font-semibold rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="record-payment-form"
                disabled={recordPaymentMutation.isPending}
                className="btn-green-45 text-white font-semibold py-2 px-4 rounded-xl transition shadow-sm active:scale-95"
              >
                {recordPaymentMutation.isPending ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
