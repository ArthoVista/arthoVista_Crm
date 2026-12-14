import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import {
  Radio, PhoneCall, MessageSquare, Mail, RefreshCw,
  CheckCircle2, Copy, Check, Play
} from 'lucide-react';

export const IntegrationHub: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeChannel, setActiveChannel] = useState<'justdial' | 'indiamart' | 'dialer' | 'whatsapp' | 'email' | 'failed_queue'>('justdial');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any>(null);

  // Reconciliation data
  const { data: reconData } = useQuery({
    queryKey: ['webhook-reconciliation'],
    queryFn: async () => {
      const res = await api.get('/webhooks/reconciliation');
      return res.data.data;
    }
  });

  // Failed queue
  const { data: failedLogs, isLoading: isLoadingFailed } = useQuery({
    queryKey: ['webhook-failed-queue'],
    queryFn: async () => {
      const res = await api.get('/webhooks/failed-queue');
      return res.data.data;
    }
  });

  // Copy helper
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Test JustDial Webhook Mutation
  const testJustDialMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        lead_id: `JD_TEST_${Date.now()}`,
        name: 'Arun Verma',
        mobile: '9876543210',
        email: 'arun.verma@example.com',
        service: 'GST Registration & Filing',
        city: 'Delhi'
      };
      const res = await api.post('/webhooks/justdial', payload);
      return res.data;
    },
    onSuccess: (data) => {
      setTestResult({ provider: 'JustDial', data });
      queryClient.invalidateQueries({ queryKey: ['webhook-reconciliation'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    }
  });

  // Test IndiaMART Push API Mutation
  const testIndiaMartMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        QUERY_ID: `IM_TEST_${Date.now()}`,
        SENDER_NAME: 'Sunita Mehra',
        SENDER_MOBILE: '9812345678',
        SENDER_EMAIL: 'sunita.mehra@company.in',
        GLUSR_USR_COMPANYNAME: 'Mehra Exports',
        SUBJECT: 'Commercial Machinery Loan',
        QUERY_MESSAGE: 'Looking for 50 Lakhs machinery financing with quick disbursement.',
        SENDER_CITY: 'Mumbai'
      };
      const res = await api.post('/webhooks/indiamart', payload);
      return res.data;
    },
    onSuccess: (data) => {
      setTestResult({ provider: 'IndiaMART', data });
      queryClient.invalidateQueries({ queryKey: ['webhook-reconciliation'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    }
  });

  // Retry Failed Webhook Mutation
  const retryMutation = useMutation({
    mutationFn: async (logId: string) => {
      const res = await api.post(`/webhooks/failed-queue/${logId}/retry`);
      return res.data;
    },
    onSuccess: () => {
      alert('Payload flagged as resolved.');
      queryClient.invalidateQueries({ queryKey: ['webhook-failed-queue'] });
      queryClient.invalidateQueries({ queryKey: ['webhook-reconciliation'] });
    }
  });

  const webhookBaseUrl = `${window.location.protocol}//${window.location.hostname}:5000/api/webhooks`;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-5 rounded-xl shadow-clean flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-[8px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] border border-[#FFC299]/60 dark:border-[#EA580C]/25 flex items-center justify-center flex-shrink-0">
            <Radio className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
                Integrations &amp; Telephony Hub
              </h1>
              <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C] px-2 py-0.5 rounded-md border border-[#FFC299]/70 dark:border-[#EA580C]/30">
                Connectors
              </span>
            </div>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
              Real-time webhook connectors for JustDial, IndiaMART Push API, VoIP dialers, WhatsApp, and Email.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#ECFDF3] text-[#16A34A] border border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/30 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            <span>JustDial: Active</span>
          </div>
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#ECFDF3] text-[#16A34A] border border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/30 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            <span>IndiaMART: Active</span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-1.5 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-1.5 rounded-[10px]">
        {[
          { id: 'justdial', name: 'JustDial Webhook' },
          { id: 'indiamart', name: 'IndiaMART Push API' },
          { id: 'dialer', name: 'Click-to-Call / VoIP' },
          { id: 'whatsapp', name: 'WhatsApp Web & API' },
          { id: 'email', name: 'Email / SMTP' },
          { id: 'failed_queue', name: `Failed Queue (${reconData?.failedQueueCount || 0})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveChannel(tab.id as any); setTestResult(null); }}
            className={`py-2 px-3 text-center rounded-[7px] text-xs font-semibold transition-colors ${activeChannel === tab.id
                ? 'bg-[#20252E] text-white dark:bg-[#EA580C] dark:text-white'
                : 'text-[#667085] dark:text-[#98A2B3] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]'
              }`}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* 1. JUSTDIAL CONNECTOR */}
      {activeChannel === 'justdial' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-dark-800 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-white flex items-center space-x-2">
                  <span>JustDial Lead Webhook Listener</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Idempotent</span>
                </h2>
                <p className="text-xs text-slate-400">Incoming inquiries are automatically parsed, deduplicated by phone/Lead ID, and tagged Source = JustDial.</p>
              </div>

              <button
                onClick={() => testJustDialMutation.mutate()}
                disabled={testJustDialMutation.isPending}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl btn-tri-45 font-bold text-xs transition disabled:opacity-50 active:scale-95 cursor-pointer shadow-md"
              >
                {testJustDialMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                <span>Simulate Webhook Push</span>
              </button>
            </div>

            {/* Webhook URL Box */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-white">Your Public Webhook URL (Paste into JustDial Partner Portal):</label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={`${webhookBaseUrl}/justdial`}
                  className="flex-1 font-mono text-xs p-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white outline-none"
                />
                <button
                  onClick={() => handleCopy(`${webhookBaseUrl}/justdial`, 'jd_url')}
                  className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-dark-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-dark-200 transition"
                >
                  {copiedKey === 'jd_url' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Test Execution Output */}
            {testResult && testResult.provider === 'JustDial' && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">✓ Test Lead Received Successfully!</p>
                <p className="text-emerald-700 dark:text-emerald-400">
                  Lead #{testResult.data.leadId} created and allocated to active sales rep via Round Robin rule.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. INDIAMART CONNECTOR */}
      {activeChannel === 'indiamart' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-dark-800 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-white flex items-center space-x-2">
                  <span>IndiaMART Lead Push API Receiver</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Idempotent</span>
                </h2>
                <p className="text-xs text-slate-400">Maps QUERY_ID, SENDER_MOBILE, SENDER_NAME, and inquiry specifications directly into CRM lead schema.</p>
              </div>

              <button
                onClick={() => testIndiaMartMutation.mutate()}
                disabled={testIndiaMartMutation.isPending}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl btn-tri-45 font-bold text-xs transition disabled:opacity-50 active:scale-95 cursor-pointer shadow-md"
              >
                {testIndiaMartMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                <span>Simulate Push API Query</span>
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-white">IndiaMART Push API Endpoint:</label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={`${webhookBaseUrl}/indiamart`}
                  className="flex-1 font-mono text-xs p-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white outline-none"
                />
                <button
                  onClick={() => handleCopy(`${webhookBaseUrl}/indiamart`, 'im_url')}
                  className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-dark-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-dark-200 transition"
                >
                  {copiedKey === 'im_url' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {testResult && testResult.provider === 'IndiaMART' && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">✓ IndiaMART B2B Lead Landed Successfully!</p>
                <p className="text-emerald-700 dark:text-emerald-400">
                  Lead #{testResult.data.leadId} created with product specifications and allocated to sales rep.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. CLICK-TO-CALL / VOIP */}
      {activeChannel === 'dialer' && (
        <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-3xl p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-black text-slate-800 dark:text-white flex items-center space-x-2">
              <PhoneCall className="h-5 w-5 text-primary-600" />
              <span>Telephony & Click-to-Call Configuration</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Configures desktop tel: softphone dispatch, VoIP PBX webhook callback, and call recording sync.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-dark-800/40 border border-slate-200 dark:border-dark-700 space-y-2">
              <p className="text-xs font-bold text-slate-800 dark:text-white">Desktop Default Dialer (tel: protocol)</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Clicking "Call" instantly launches your system dialer (Your Phone, Skype, FaceTime, MicroSIP). If softphone is unavailable, an automatic manual call log fallback prompts notes entry.
              </p>
              <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Enabled by Default</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-dark-800/40 border border-slate-200 dark:border-dark-700 space-y-2">
              <p className="text-xs font-bold text-slate-800 dark:text-white">Cloud VoIP API (Exotel / Knowlarity / Twilio)</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Webhook URL for automatic call duration and MP3 call recording synchronization:
              </p>
              <code className="text-[11px] font-mono text-primary-600 block bg-white dark:bg-dark-900 p-2 rounded-lg border border-slate-200 dark:border-dark-700 truncate">
                {webhookBaseUrl}/dialer/call-event
              </code>
            </div>
          </div>
        </div>
      )}

      {/* 4. WHATSAPP & EMAIL */}
      {(activeChannel === 'whatsapp' || activeChannel === 'email') && (
        <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-3xl p-6 shadow-sm space-y-4">
          <h2 className="text-base font-black text-slate-800 dark:text-white flex items-center space-x-2">
            {activeChannel === 'whatsapp' ? <MessageSquare className="h-5 w-5 text-emerald-500" /> : <Mail className="h-5 w-5 text-blue-500" />}
            <span>{activeChannel === 'whatsapp' ? 'WhatsApp Integration' : 'Email SMTP & MailerCloud'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-dark-400">
            {activeChannel === 'whatsapp'
              ? 'Supports standard wa.me direct deep-links and WhatsApp Business Cloud API with template tracking and timeline logging.'
              : 'Configured with SMTP / MailerCloud transactional relay for instantaneous quotation PDFs and follow-up templates.'}
          </p>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-dark-800/40 border border-slate-200 dark:border-dark-700 space-y-2 text-xs">
            <p className="font-bold text-slate-700 dark:text-white">Active Features:</p>
            <p className="text-slate-500 dark:text-dark-400">• Automated Activity Timeline Logging • Saved Templates Selector • Delivery Status Tracking</p>
          </div>
        </div>
      )}

      {/* 5. FAILED WEBHOOK QUEUE */}
      {activeChannel === 'failed_queue' && (
        <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-dark-800 pb-4">
            <div>
              <h2 className="text-sm font-black text-slate-800 dark:text-white">Failed / Malformed Webhook Payloads</h2>
              <p className="text-xs text-slate-400">Review and resolve malformed payloads without losing leads.</p>
            </div>
          </div>

          {isLoadingFailed ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading failed queue...</div>
          ) : !failedLogs || failedLogs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">No Failed Webhooks</p>
              <p className="text-xs text-slate-400">All incoming lead events processed cleanly without failures.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {failedLogs.map((log: any) => (
                <div key={log._id} className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-red-800 dark:text-red-300 uppercase">{log.provider} — {log.eventType}</p>
                      <p className="text-[11px] text-red-600 dark:text-red-400">Reason: {log.error || 'Payload format error'}</p>
                    </div>
                    <button
                      onClick={() => retryMutation.mutate(log._id)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition"
                    >
                      Mark Resolved
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-white dark:bg-dark-900 text-[11px] font-mono text-slate-700 dark:text-dark-200 overflow-x-auto border border-red-100 dark:border-red-900/40">
                    {JSON.stringify(log.payload, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
