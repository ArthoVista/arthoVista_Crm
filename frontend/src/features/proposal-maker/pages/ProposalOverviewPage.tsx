import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  Files,
  Layers,
  Package,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, EmptyState } from '../../../components/ui';
import {
  extractApiErrorMessage,
  proposalMakerApi,
} from '../api/proposalMakerApi';
import {
  ProposalErrorBanner,
  ProposalSkeletonCards,
} from '../components/ProposalStateFeedback';
import { ProposalStatusBadge } from '../components/ProposalStatusBadge';
import type { ProposalStatus } from '../types/proposal.types';
import { formatInr } from '../utils/proposalCalculations';

const STATUS_CHART_COLORS: Record<string, string> = {
  draft: '#98A2B3',
  pending_approval: '#D97706',
  approved: '#0EA5E9',
  sent: '#2563EB',
  viewed: '#FB923C',
  accepted: '#16A34A',
  rejected: '#DC2626',
  expired: '#475467',
  cancelled: '#64748B',
};

const STATUS_LABELS: Array<{ status: ProposalStatus; label: string }> = [
  { status: 'draft', label: 'Draft' },
  { status: 'pending_approval', label: 'Pending Approval' },
  { status: 'approved', label: 'Approved' },
  { status: 'sent', label: 'Sent' },
  { status: 'viewed', label: 'Viewed' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'rejected', label: 'Rejected' },
  { status: 'expired', label: 'Expired' },
];

const ChartTooltip = ({ active, payload, label, currency }: any) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px] px-3 py-2.5 shadow-clean-lg text-xs">
      {label && (
        <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7] mb-1.5 pb-1 border-b border-[#E5E5E3] dark:border-[#343B46]">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry: any, idx: number) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: entry.color || entry.payload?.fill || '#EA580C',
                }}
              />
              <span className="text-[#667085] dark:text-[#98A2B3]">
                {entry.name}:
              </span>
            </div>
            <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
              {currency
                ? formatInr(Number(entry.value || 0))
                : Number(entry.value || 0).toLocaleString('en-IN')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProposalOverviewPage: React.FC = () => {
  const [trendMode, setTrendMode] = useState<'count' | 'value'>('count');
  const [activityTab, setActivityTab] = useState<'proposals' | 'audit'>(
    'proposals'
  );

  const {
    data: overview,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['proposal-overview'],
    queryFn: () => proposalMakerApi.getOverview(),
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <ProposalSkeletonCards count={8} />
      </div>
    );
  }

  if (error || !overview) {
    return (
      <ProposalErrorBanner
        message={extractApiErrorMessage(
          error,
          'Unable to load Proposal Maker overview metrics from the server.'
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  const counts = overview.counts;

  const kpiCards = [
    {
      title: 'Total Proposals',
      value: counts.total,
      icon: Files,
      accent: true,
      subtext: `${formatInr(overview.totalPipelineValue)} total value`,
      to: '/proposal-maker/proposals',
    },
    {
      title: 'Draft',
      value: counts.draft,
      icon: FileText,
      accent: false,
      subtext: 'In preparation',
      to: '/proposal-maker/proposals?status=draft',
    },
    {
      title: 'Pending Approval',
      value: counts.pending_approval,
      icon: Clock,
      accent: false,
      subtext: 'Awaiting internal review',
      to: '/proposal-maker/approvals',
    },
    {
      title: 'Sent',
      value: counts.sent,
      icon: Send,
      accent: false,
      subtext: 'Shared with client',
      to: '/proposal-maker/proposals?status=sent',
    },
    {
      title: 'Viewed',
      value: counts.viewed,
      icon: Eye,
      accent: false,
      subtext: 'Opened by prospect',
      to: '/proposal-maker/proposals?status=viewed',
    },
    {
      title: 'Accepted',
      value: counts.accepted,
      icon: CheckCircle2,
      accent: false,
      subtext: `${formatInr(overview.acceptedValue)} won`,
      to: '/proposal-maker/proposals?status=accepted',
    },
    {
      title: 'Rejected',
      value: counts.rejected,
      icon: XCircle,
      accent: false,
      subtext: 'Declined by client',
      to: '/proposal-maker/proposals?status=rejected',
    },
    {
      title: 'Expired',
      value: counts.expired,
      icon: AlertCircle,
      accent: false,
      subtext: 'Past validity window',
      to: '/proposal-maker/proposals?status=expired',
    },
  ];

  const statusDistribution = STATUS_LABELS.map((item) => ({
    status: item.status,
    name: item.label,
    count: counts[item.status] || 0,
  }));
  const pieData = statusDistribution.filter((d) => d.count > 0);

  const quickActions = [
    {
      title: 'Create New Proposal',
      description: 'Link a CRM lead, pick services, and calculate GST',
      to: '/proposal-maker/create',
      icon: FilePlus2,
      primary: true,
    },
    {
      title: 'View All Proposals',
      description: 'Search, filter, duplicate, or submit drafts',
      to: '/proposal-maker/proposals',
      icon: Files,
      primary: false,
    },
    {
      title: 'Manage Templates',
      description: 'Standardize MSME, Udyam, Loan & Startup blueprints',
      to: '/proposal-maker/templates',
      icon: Layers,
      primary: false,
    },
    {
      title: 'Manage Services',
      description: 'Edit service catalogue, pricing & GST defaults',
      to: '/proposal-maker/services',
      icon: Package,
      primary: false,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/60 dark:hover:border-[#FB923C]/50 rounded-xl p-4 shadow-clean hover:shadow-clean-md transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
                  {card.title}
                </span>
                <div
                  className={`w-8 h-8 rounded-[8px] flex items-center justify-center border ${
                    card.accent
                      ? 'bg-[#FFF1E8] text-[#EA580C] border-[#FFC299]/60 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30'
                      : 'bg-[#F8F8F7] text-[#343B46] border-[#E5E5E3] group-hover:bg-[#FFF1E8] group-hover:text-[#EA580C] dark:bg-[#171B22] dark:text-[#98A2B3] dark:border-[#343B46]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline justify-between">
                  <span
                    className={`text-2xl font-bold tracking-tight tabular-nums ${
                      card.accent
                        ? 'text-[#EA580C] dark:text-[#FB923C]'
                        : 'text-[#20252E] dark:text-[#F8F8F7]'
                    }`}
                  >
                    {card.value}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#98A2B3] opacity-0 group-hover:opacity-100 group-hover:text-[#EA580C] transition-opacity" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#667085] dark:text-[#98A2B3] truncate">
                  {card.subtext}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 2. Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {quickActions.map((qa) => {
          const Icon = qa.icon;
          return (
            <Link
              key={qa.title}
              to={qa.to}
              className={`rounded-xl p-4 border transition-all flex items-start gap-3 ${
                qa.primary
                  ? 'bg-[#EA580C] text-white border-[#EA580C] hover:bg-[#C2410C] shadow-clean'
                  : 'bg-white dark:bg-[#20252E] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/50 shadow-clean'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  qa.primary
                    ? 'bg-white/15 text-white'
                    : 'bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p
                  className={`text-xs font-bold ${
                    qa.primary ? 'text-white' : 'text-[#20252E] dark:text-[#F8F8F7]'
                  }`}
                >
                  {qa.title}
                </p>
                <p
                  className={`text-[11px] mt-0.5 leading-snug ${
                    qa.primary
                      ? 'text-white/85'
                      : 'text-[#667085] dark:text-[#98A2B3]'
                  }`}
                >
                  {qa.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 3. Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[7px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
                  <TrendingUp className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                  Proposal Creation Trends &amp; Monthly Value
                </h3>
              </div>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1">
                Live database metrics across created, accepted, and rejected proposals.
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F8F8F7] dark:bg-[#171B22] p-1 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] self-start">
              <button
                type="button"
                onClick={() => setTrendMode('count')}
                className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                  trendMode === 'count'
                    ? 'bg-white dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] shadow-xs'
                    : 'text-[#667085] dark:text-[#98A2B3]'
                }`}
              >
                Creation Trends
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('value')}
                className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                  trendMode === 'value'
                    ? 'bg-white dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] shadow-xs'
                    : 'text-[#667085] dark:text-[#98A2B3]'
                }`}
              >
                Monthly Value
              </button>
            </div>
          </div>

          <div className="h-72 w-full rounded-[10px] bg-[#F8F8F7]/60 dark:bg-[#171B22]/50 border border-[#E5E5E3]/70 dark:border-[#343B46]/70 p-3">
            {overview.monthlyTrends.length === 0 ? (
              <EmptyState
                icon={<TrendingUp className="h-5 w-5" />}
                title="No proposal trends yet"
                description="Create your first proposal to populate monthly trends and pipeline value."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {trendMode === 'count' ? (
                  <AreaChart
                    data={overview.monthlyTrends}
                    margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="propOrangeGrad2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EA580C" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#EA580C" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="month" stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#667085" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                    <Area
                      type="monotone"
                      dataKey="created"
                      name="Created"
                      stroke="#EA580C"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#propOrangeGrad2)"
                    />
                    <Area
                      type="monotone"
                      dataKey="accepted"
                      name="Accepted"
                      stroke="#16A34A"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                    <Area
                      type="monotone"
                      dataKey="rejected"
                      name="Rejected"
                      stroke="#DC2626"
                      strokeWidth={1.8}
                      strokeDasharray="4 4"
                      fillOpacity={0}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={overview.monthlyTrends}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                    <XAxis dataKey="month" stroke="#667085" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#667085"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip content={<ChartTooltip currency />} />
                    <Bar
                      dataKey="value"
                      name="Proposal Value"
                      fill="#EA580C"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[7px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
              <BarChart3 className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Status &amp; Conversion
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                Conversion Rate
              </p>
              <p className="text-xl font-bold text-[#16A34A] mt-1 tabular-nums">
                {overview.conversionRate}%
              </p>
              <p className="text-[10px] text-[#667085] dark:text-[#98A2B3]">
                Accepted / Decided
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                Accepted vs Rejected
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-bold text-[#16A34A] tabular-nums">
                  {counts.accepted}
                </span>
                <span className="text-xs text-[#667085]">vs</span>
                <span className="text-xl font-bold text-[#DC2626] tabular-nums">
                  {counts.rejected}
                </span>
              </div>
              <p className="text-[10px] text-[#667085] dark:text-[#98A2B3]">
                Outcome ratio
              </p>
            </div>
          </div>

          <div className="h-44 w-full">
            {pieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#667085]">
                No proposals recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={68}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_CHART_COLORS[entry.status] || '#98A2B3'}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="space-y-1.5">
            {statusDistribution.map((row) => (
              <div
                key={row.status}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: STATUS_CHART_COLORS[row.status] || '#98A2B3',
                    }}
                  />
                  <span className="text-[#667085] dark:text-[#98A2B3]">
                    {row.name}
                  </span>
                </div>
                <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 4. Recent Activity */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[7px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
              <Activity className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                Recent Proposal Activity &amp; Audit Trail
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                Latest organization proposals and immutable audit log transitions.
              </p>
            </div>
          </div>

          <div className="flex gap-1 bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] p-1 rounded-[8px]">
            <button
              type="button"
              onClick={() => setActivityTab('proposals')}
              className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                activityTab === 'proposals'
                  ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                  : 'text-[#667085] dark:text-[#98A2B3]'
              }`}
            >
              Recent Proposals
            </button>
            <button
              type="button"
              onClick={() => setActivityTab('audit')}
              className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                activityTab === 'audit'
                  ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                  : 'text-[#667085] dark:text-[#98A2B3]'
              }`}
            >
              Audit Logs
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#E5E5E3] dark:divide-[#343B46] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl overflow-hidden">
          {activityTab === 'proposals' ? (
            overview.recentProposals.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="No proposals created yet"
                description="Create your first proposal to track client engagement and outcomes."
              />
            ) : (
              overview.recentProposals.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#20252E]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#EA580C] flex-shrink-0" />
                      <span className="font-mono text-xs font-semibold text-[#EA580C]">
                        {p.proposalNumber}
                      </span>
                      <span className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                        {p.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] mt-0.5">
                      {p.clientName} • {p.salespersonName} •{' '}
                      {String(p.proposalDate).slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                      {formatInr(p.grandTotal)}
                    </span>
                    <ProposalStatusBadge status={p.status} />
                  </div>
                </div>
              ))
            )
          ) : overview.recentAuditLogs.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No audit events yet"
              description="Lifecycle events will appear here automatically."
            />
          ) : (
            overview.recentAuditLogs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-[#20252E]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    {log.action}
                  </p>
                  <p className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                    {log.entity} • {log.actorName}
                  </p>
                </div>
                <span className="text-[11px] text-[#667085] dark:text-[#98A2B3] tabular-nums">
                  {new Date(log.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
