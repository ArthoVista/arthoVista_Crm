import React, { useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  Download,
  Layers,
  Lightbulb,
  ListChecks,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  Field,
  Modal,
  inputBaseClass,
} from '../../../components/ui';
import { ProposalApprovalWorkflow } from '../components/ProposalApprovalWorkflow';
import { ProposalDemoDataManager } from '../components/ProposalDemoDataManager';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import { ProposalLifecycleTracker } from '../components/ProposalLifecycleTracker';
import { ProposalTemplateEditor } from '../components/ProposalTemplateEditor';
import { computePhase4Analytics } from '../demo/proposalAnalyticsService';
import {
  ALL_LIFECYCLE_STATUSES,
  buildDefaultTemplate,
  bulkArchiveProposalsOp,
  bulkAssignSalespersonOp,
  decideApprovalStageOp,
  exportProposalsCsv,
  getTodayYmd,
  LIFECYCLE_STATUS_LABELS,
  loadPhase4State,
  resetPhase4State,
  savePhase4State,
  transitionLifecycleOp,
  type CustomTemplateConfig,
  type LifecycleStatus,
  type Phase4DemoState,
} from '../demo/proposalPhase4DemoStore';
import { createFollowUpOp } from '../demo/proposalFollowUpService';
import { formatInr } from '../utils/proposalCalculations';

const PIE_COLORS = ['#EA580C', '#16A34A', '#2563EB', '#D97706', '#DC2626', '#64748B', '#0EA5E9'];

export const ProposalReportsPage: React.FC = () => {
  const [state, setState] = useState<Phase4DemoState>(() => loadPhase4State());
  const [tab, setTab] = useState<'analytics' | 'bulk' | 'approvals' | 'templates' | 'demo_data'>(
    'analytics'
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Advanced bulk filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LifecycleStatus | 'all'>('all');
  const [salespersonFilter, setSalespersonFilter] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<'archive' | 'assign' | null>(null);
  const [bulkAssignee, setBulkAssignee] = useState('Arjun Verma');
  const [activeLifecycleId, setActiveLifecycleId] = useState<string>(
    () => state.proposals[0]?.id || ''
  );

  // Template builder state
  const [editingTpl, setEditingTpl] = useState<CustomTemplateConfig>(
    () => state.templates[0] || buildDefaultTemplate()
  );

  // Simulated reviewer actor for separation-of-duties testing
  const [actingReviewer, setActingReviewer] = useState('Sonia TL');

  const commit = (next: Phase4DemoState, msg?: string) => {
    savePhase4State(next);
    setState(next);
    if (msg) {
      setNotice(msg);
      setTimeout(() => setNotice(null), 4000);
    }
  };

  const analytics = useMemo(
    () => computePhase4Analytics(state, { from: dateFrom || undefined, to: dateTo || undefined }),
    [state, dateFrom, dateTo]
  );

  const salespeople = useMemo(
    () => Array.from(new Set(state.proposals.map((p) => p.salespersonName))),
    [state.proposals]
  );

  const filteredBulk = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.proposals.filter((p) => {
      if (p.archived) return false;
      const snap =
        p.versions.find((v) => v.versionNumber === p.currentVersion) ||
        p.versions[p.versions.length - 1];
      const amt = snap?.grandTotal || 0;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (salespersonFilter && p.salespersonName !== salespersonFilter) return false;
      if (minAmount && amt < Number(minAmount)) return false;
      if (maxAmount && amt > Number(maxAmount)) return false;
      if (q) {
        const hit =
          p.proposalNumber.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.clientName.toLowerCase().includes(q) ||
          p.companyName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [state.proposals, search, statusFilter, salespersonFilter, minAmount, maxAmount]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleExportCsv = () => {
    const targets =
      selectedIds.length > 0
        ? state.proposals.filter((p) => selectedIds.includes(p.id))
        : filteredBulk;
    const csv = exportProposalsCsv(targets);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proposal_demo_export_${getTodayYmd(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`Exported ${targets.length} demo proposal(s) to CSV.`);
  };

  const activeLifecycleProp =
    state.proposals.find((p) => p.id === activeLifecycleId) || state.proposals[0];

  const handleGenerateSample = (type: 'follow_up' | 'negotiation' | 'approval' | 'expired') => {
    if (type === 'follow_up' && state.proposals[0]) {
      commit(
        createFollowUpOp(state, {
          proposalId: state.proposals[0].id,
          dueDate: getTodayYmd(1),
          assignedTo: state.proposals[0].salespersonName,
          priority: 'high',
          notes: 'Auto-generated demo follow-up reminder.',
        }),
        'Added sample follow-up.'
      );
      return;
    }
    if (type === 'expired') {
      const next = transitionLifecycleOp(
        state,
        state.proposals[0].id,
        'expired',
        'Demo Generator',
        'Simulated expiry event'
      );
      commit(next, 'Marked sample proposal expired (if valid transition).');
      return;
    }
    setNotice(`Sample "${type}" scenario is already available in Phase 4 demo seed.`);
  };

  return (
    <div className="space-y-4">
      <ProposalDemoModeBanner
        onReset={() => {
          const fresh = resetPhase4State();
          setState(fresh);
          setEditingTpl(fresh.templates[0]);
          setSelectedIds([]);
          setNotice('Phase 4 demo data reset to defaults.');
        }}
      />

      {notice && (
        <div className="px-4 py-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
          {notice}
        </div>
      )}

      {/* Workspace Sub-tabs */}
      <div className="flex flex-wrap gap-1 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-1.5 rounded-xl shadow-clean">
        {[
          { id: 'analytics', label: 'Analytics & Insights', icon: BarChart3 },
          { id: 'bulk', label: 'Advanced List & Lifecycle', icon: ListChecks },
          { id: 'approvals', label: '4-Stage Approvals', icon: ShieldCheck },
          { id: 'templates', label: 'Template Builder', icon: Layers },
          { id: 'demo_data', label: 'Demo Data Manager', icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === t.id
                  ? 'bg-[#FFF1E8] text-[#EA580C]'
                  : 'text-[#667085] hover:bg-[#F8F8F7]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS & BUSINESS INSIGHTS */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <Card padding="md" className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#20252E]">
                Business Intelligence &amp; Reporting (Demo Data)
              </h3>
              <p className="text-xs text-[#667085]">
                Every KPI, chart, and insight below is computed dynamically from Phase 4 mock records.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={inputBaseClass}
              />
              <span className="text-[#667085]">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={inputBaseClass}
              />
              {(dateFrom || dateTo) && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </Card>

          {/* 10 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              ['Total Proposals', analytics.kpis.totalProposals],
              ['Total Value', formatInr(analytics.kpis.totalValue)],
              ['Accepted Value', formatInr(analytics.kpis.acceptedValue)],
              ['Rejected Value', formatInr(analytics.kpis.rejectedValue)],
              ['Pending Approval Value', formatInr(analytics.kpis.pendingApprovalValue)],
              ['Negotiation Value', formatInr(analytics.kpis.negotiationValue)],
              ['Expired Proposals', analytics.kpis.expiredProposals],
              ['Avg Proposal Value', formatInr(analytics.kpis.averageProposalValue)],
              ['Avg Accept Time', `${analytics.kpis.averageAcceptanceDays} days`],
              ['Follow-ups Due', analytics.kpis.followUpsDue],
            ].map(([label, val]) => (
              <Card key={String(label)} padding="md">
                <p className="text-[10px] font-semibold uppercase text-[#667085]">{label}</p>
                <p className="text-lg font-bold text-[#20252E] mt-1 tabular-nums">{val}</p>
              </Card>
            ))}
          </div>

          {/* Business Insights Strip */}
          <Card padding="md" className="space-y-2">
            <h4 className="text-xs font-bold text-[#20252E] flex items-center gap-1.5">
              <Lightbulb className="h-3.5 w-3.5 text-[#EA580C]" />
              <span>Automated Business Insights (Demo)</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Top Acceptance Rate:</strong>{' '}
                {analytics.insights.topSalesperson
                  ? `${analytics.insights.topSalesperson.name} (${analytics.insights.topSalesperson.acceptanceRate}%)`
                  : '—'}
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Top Service Value:</strong>{' '}
                {analytics.insights.topService
                  ? `${analytics.insights.topService.name} (${formatInr(analytics.insights.topService.value)})`
                  : '—'}
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Highest Discount:</strong>{' '}
                {analytics.insights.highestDiscountProposal
                  ? `${analytics.insights.highestDiscountProposal.proposalNumber} (${analytics.insights.highestDiscountProposal.discountPercent}%)`
                  : '—'}
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Awaiting Client:</strong> {analytics.insights.awaitingClientCount} proposal(s)
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Approaching Expiry (7d):</strong> {analytics.insights.approachingExpiryCount} proposal(s)
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3]">
                <strong>Stuck in Negotiation:</strong> {analytics.insights.stuckInNegotiationCount} proposal(s)
              </div>
            </div>
          </Card>

          {/* 8 Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">1. Proposal Status Distribution</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.charts.statusDistribution} dataKey="count" nameKey="name" innerRadius={42} outerRadius={72}>
                      {analytics.charts.statusDistribution.map((e, i) => (
                        <Cell key={e.status} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">2. Monthly Proposal Value</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="month" fontSize={10} />
                    <YAxis fontSize={10} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                    <Tooltip formatter={(v: any) => formatInr(Number(v))} />
                    <Bar dataKey="value" fill="#EA580C" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">3. Acceptance Trend</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.charts.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="month" fontSize={10} />
                    <YAxis fontSize={10} allowDecimals={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="total" stroke="#EA580C" fill="#FFF1E8" />
                    <Area type="monotone" dataKey="accepted" stroke="#16A34A" fill="#ECFDF3" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">4. Salesperson Performance (Value)</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.salespersonPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="name" fontSize={10} />
                    <YAxis fontSize={10} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                    <Tooltip formatter={(v: any) => formatInr(Number(v))} />
                    <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">5. Service-wise Revenue</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.serviceRevenue} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" horizontal={false} />
                    <XAxis type="number" fontSize={10} />
                    <YAxis type="category" dataKey="name" width={110} fontSize={9} />
                    <Tooltip formatter={(v: any) => formatInr(Number(v))} />
                    <Bar dataKey="value" fill="#16A34A" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">6. Discount Analysis (%)</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.discountAnalysis}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="proposalNumber" fontSize={9} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <Bar dataKey="discountPercent" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">7. Proposal Conversion Funnel</h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.funnel} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} fontSize={10} />
                    <YAxis type="category" dataKey="stage" width={85} fontSize={10} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#EA580C" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="md" className="space-y-2">
              <h4 className="text-xs font-bold">
                8. Follow-up Completion Rate ({analytics.kpis.followUpCompletionRate}%)
              </h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.charts.followUpBreakdown} dataKey="count" nameKey="name" innerRadius={42} outerRadius={72}>
                      <Cell fill="#16A34A" />
                      <Cell fill="#D97706" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: ADVANCED LIST, BULK OPS & LIFECYCLE */}
      {tab === 'bulk' && (
        <div className="space-y-4">
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {state.filterPresets.map((pre) => (
                  <button
                    key={pre.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(pre.status || 'all');
                      setMinAmount(pre.minAmount ? String(pre.minAmount) : '');
                    }}
                    className="px-2.5 py-1 rounded-md border border-[#E5E5E3] bg-[#F8F8F7] text-[11px] font-semibold hover:border-[#EA580C]"
                  >
                    Preset: {pre.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<UserCheck className="h-3.5 w-3.5" />}
                  disabled={selectedIds.length === 0}
                  onClick={() => setBulkConfirm('assign')}
                >
                  Bulk Assign ({selectedIds.length})
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Archive className="h-3.5 w-3.5" />}
                  disabled={selectedIds.length === 0}
                  onClick={() => setBulkConfirm('archive')}
                >
                  Bulk Archive ({selectedIds.length})
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={handleExportCsv}
                >
                  Export CSV
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <input
                type="text"
                placeholder="Search #, title, client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={inputBaseClass}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className={inputBaseClass}
              >
                <option value="all">All Statuses</option>
                {ALL_LIFECYCLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {LIFECYCLE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <select
                value={salespersonFilter}
                onChange={(e) => setSalespersonFilter(e.target.value)}
                className={inputBaseClass}
              >
                <option value="">All Salespeople</option>
                {salespeople.map((rep) => (
                  <option key={rep} value={rep}>
                    {rep}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Min ₹"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className={inputBaseClass}
              />
              <input
                type="number"
                placeholder="Max ₹"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className={inputBaseClass}
              />
            </div>

            <div className="overflow-x-auto border border-[#E5E5E3] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F7] text-[10px] uppercase font-semibold text-[#667085] border-b border-[#E5E5E3]">
                  <tr>
                    <th className="py-2.5 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredBulk.length > 0 &&
                          selectedIds.length === filteredBulk.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? filteredBulk.map((p) => p.id) : []
                          )
                        }
                        className="accent-[#EA580C]"
                      />
                    </th>
                    <th className="py-2.5 px-3">Proposal</th>
                    <th className="py-2.5 px-3">Client / Company</th>
                    <th className="py-2.5 px-3">Salesperson</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Expiry</th>
                    <th className="py-2.5 px-3">Lifecycle Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E3]">
                  {filteredBulk.map((p) => {
                    const snap =
                      p.versions.find((v) => v.versionNumber === p.currentVersion) ||
                      p.versions[p.versions.length - 1];
                    const isOverdue = p.expiryDate < getTodayYmd(0);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setActiveLifecycleId(p.id)}
                        className={`cursor-pointer ${
                          activeLifecycleProp?.id === p.id ? 'bg-[#FFF1E8]/50' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleSelect(p.id)}
                            className="accent-[#EA580C]"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#EA580C]">
                          {p.proposalNumber}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-[#20252E]">{p.companyName}</p>
                          <p className="text-[11px] text-[#667085]">{p.clientName}</p>
                        </td>
                        <td className="py-2.5 px-3">{p.salespersonName}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                          {formatInr(snap.grandTotal)}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          {p.expiryDate}{' '}
                          {isOverdue && <Badge tone="danger">Overdue</Badge>}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge tone="info">{LIFECYCLE_STATUS_LABELS[p.status]}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {activeLifecycleProp && (
            <Card padding="md" className="space-y-3">
              <h4 className="text-sm font-bold text-[#20252E]">
                Lifecycle Tracker · {activeLifecycleProp.proposalNumber} — {activeLifecycleProp.companyName}
              </h4>
              <ProposalLifecycleTracker
                proposal={activeLifecycleProp}
                onTransition={(toStatus, reason) => {
                  try {
                    const next = transitionLifecycleOp(
                      state,
                      activeLifecycleProp.id,
                      toStatus,
                      actingReviewer,
                      reason
                    );
                    commit(next, `Updated status to ${LIFECYCLE_STATUS_LABELS[toStatus]}.`);
                  } catch (err: any) {
                    setNotice(err?.message || 'Transition failed.');
                  }
                }}
              />
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: 4-STAGE INTERNAL APPROVAL WORKFLOW */}
      {tab === 'approvals' && (
        <div className="space-y-4">
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#20252E]">
                Multi-Stage Internal Approval Workflow (Demo)
              </h3>
              <p className="text-xs text-[#667085]">
                Switch simulated acting user to verify separation-of-duties (creator cannot approve own proposal).
              </p>
            </div>
            <select
              value={actingReviewer}
              onChange={(e) => setActingReviewer(e.target.value)}
              className={`${inputBaseClass} !w-auto`}
            >
              <option value="Sonia TL">Acting as: Sonia TL (Team Leader)</option>
              <option value="Kunal Finance">Acting as: Kunal Finance (Finance)</option>
              <option value="Vikram Manager">Acting as: Vikram Manager (Manager)</option>
              <option value="Riya Sharma">Acting as: Riya Sharma (Creator — blocked)</option>
            </select>
          </Card>
          {state.approvalChains.map((chain) => (
            <ProposalApprovalWorkflow
              key={chain.proposalId}
              chain={chain}
              actingUser={actingReviewer}
              onDecide={(stageKey, decision, comment) => {
                const next = decideApprovalStageOp(
                  state,
                  chain.proposalId,
                  stageKey,
                  decision,
                  actingReviewer,
                  comment
                );
                commit(next, `Recorded ${decision} on ${stageKey}.`);
              }}
            />
          ))}
        </div>
      )}

      {/* TAB 4: VISUAL TEMPLATE BUILDER */}
      {tab === 'templates' && (
        <ProposalTemplateEditor
          template={editingTpl}
          onChange={setEditingTpl}
          onSaveAsNew={() => {
            const saved: CustomTemplateConfig = {
              ...editingTpl,
              id: `tpl-custom-${Date.now()}`,
              isDefault: false,
              updatedAt: new Date().toISOString(),
            };
            commit(
              { ...state, templates: [saved, ...state.templates] },
              `Saved "${saved.name}" to Phase 4 demo templates.`
            );
          }}
          onDuplicate={() => {
            const dup: CustomTemplateConfig = {
              ...editingTpl,
              id: `tpl-dup-${Date.now()}`,
              name: `${editingTpl.name} (Copy)`,
              isDefault: false,
              updatedAt: new Date().toISOString(),
            };
            setEditingTpl(dup);
            commit(
              { ...state, templates: [dup, ...state.templates] },
              `Duplicated template as "${dup.name}".`
            );
          }}
          onRestoreDefault={() => {
            const def = buildDefaultTemplate();
            setEditingTpl(def);
            setNotice('Restored default ArthoVista template preview.');
          }}
        />
      )}

      {/* TAB 5: DEMO DATA MANAGER */}
      {tab === 'demo_data' && (
        <ProposalDemoDataManager
          onResetAll={() => {
            const fresh = resetPhase4State();
            setState(fresh);
            setEditingTpl(fresh.templates[0]);
            setSelectedIds([]);
            setNotice('Phase 4 demo workspace restored to defaults.');
          }}
          onGenerateSample={handleGenerateSample}
        />
      )}

      {/* Bulk Confirmation Modal */}
      <Modal
        isOpen={Boolean(bulkConfirm)}
        onClose={() => setBulkConfirm(null)}
        title={bulkConfirm === 'archive' ? 'Confirm Bulk Archive (Demo)' : 'Confirm Bulk Assign (Demo)'}
        maxWidth="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setBulkConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={bulkConfirm === 'archive' ? 'danger' : 'primary'}
              size="sm"
              onClick={() => {
                if (bulkConfirm === 'archive') {
                  commit(
                    bulkArchiveProposalsOp(state, selectedIds),
                    `Archived ${selectedIds.length} demo proposal(s).`
                  );
                } else if (bulkConfirm === 'assign') {
                  commit(
                    bulkAssignSalespersonOp(state, selectedIds, bulkAssignee),
                    `Assigned ${selectedIds.length} demo proposal(s) to ${bulkAssignee}.`
                  );
                }
                setSelectedIds([]);
                setBulkConfirm(null);
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        {bulkConfirm === 'archive' ? (
          <p className="text-xs text-[#475467]">
            Archive <strong>{selectedIds.length}</strong> selected demo proposal(s)? Only local Phase 4 mock data is affected.
          </p>
        ) : (
          <Field label="Assign Salesperson">
            <select
              value={bulkAssignee}
              onChange={(e) => setBulkAssignee(e.target.value)}
              className={inputBaseClass}
            >
              {salespeople.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Modal>
    </div>
  );
};
