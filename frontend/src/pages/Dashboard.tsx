import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';
import {
  Users, UserCheck, PhoneCall, Award, UserX,
  TrendingUp, ChevronRight, Target, ArrowUpRight
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, CartesianGrid
} from 'recharts';
import { Badge, Card, EmptyState, LoadingState } from '../components/ui';

const ChartTooltipContent = ({ active, payload, label }: any) => {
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
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || '#EA580C' }}
              />
              <span className="text-[#667085] dark:text-[#98A2B3] font-medium">
                {entry.name}:
              </span>
            </div>
            <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
              {Number(entry.value || 0).toLocaleString('en-IN')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const Dashboard: React.FC = () => {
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
  const isPrivileged = isManager;
  const [chartView, setChartView] = useState<'area' | 'bar'>('area');

  const getRoleBadge = (roleName: string) => {
    switch (roleName) {
      case 'Admin':
      case 'Super Admin':
        return <Badge tone="orange">Admin</Badge>;
      case 'Manager':
        return <Badge tone="graphite">Manager</Badge>;
      case 'Team Leader':
      case 'TL':
        return <Badge tone="warning">Team Leader</Badge>;
      case 'Finance':
        return <Badge tone="success">Finance</Badge>;
      case 'Operation':
      case 'Operations':
        return <Badge tone="info">Operations</Badge>;
      case 'Sale Executive':
      case 'Employee':
      default:
        return <Badge tone="neutral">Sale Executive</Badge>;
    }
  };

  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['crm-dashboard-metrics', activeOrganizationId],
    queryFn: async () => {
      const res = await api.get('/reports/crm-dashboard');
      return res.data.data;
    },
    refetchInterval: 30000,
  });

  const summary = dashboardData?.summary || {
    totalLeads: 0,
    openLeads: 0,
    convertedLeads: 0,
    lostLeads: 0,
    totalFollowups: 0,
    pendingFollowups: 0,
    completedFollowups: 0,
    overdueFollowups: 0,
    todayFollowupsCount: 0,
    totalPipelineValue: 0,
    wonRevenue: 0,
    conversionRate: 0,
    lossRate: 0,
  };

  const monthlyTrends = dashboardData?.monthlyTrends || [];
  const statusBreakdown = dashboardData?.statusBreakdown || [];
  const channelBreakdown = (dashboardData?.channelBreakdown || []).map(
    (item: any, idx: number) => {
      const channelColors = ['#EA580C', '#20252E', '#FB923C', '#667085'];
      return {
        ...item,
        fill: channelColors[idx % channelColors.length],
      };
    }
  );

  // Graphite + Orange primary palette with semantic colors only for Won & Lost
  const STATUS_COLORS: Record<string, string> = {
    New: '#20252E',
    Contacted: '#343B46',
    Qualified: '#667085',
    'Follow-up': '#FB923C',
    'Proposal Sent': '#EA580C',
    Negotiation: '#98A2B3',
    Converted: '#16A34A',
    Lost: '#DC2626',
  };

  const kpiCards = [
    {
      title: !isPrivileged ? 'My Assigned' : 'My Assigned / Total',
      value: summary.totalLeads,
      to: '/crm/leads',
      icon: Users,
      accent: false,
      subtext: 'Inbound tracking active',
      subTone: 'text-[#667085] dark:text-[#98A2B3]',
      trendIcon: TrendingUp,
    },
    {
      title: 'Open Leads',
      value: summary.openLeads,
      to: '/crm/open-leads',
      icon: UserCheck,
      accent: true,
      subtext: `₹${Number(summary.totalPipelineValue || 0).toLocaleString('en-IN')} pipeline`,
      subTone: 'text-[#667085] dark:text-[#98A2B3]',
    },
    {
      title: 'Follow Up',
      value: summary.pendingFollowups ?? summary.totalFollowups,
      to: '/crm/followups',
      icon: PhoneCall,
      accent: false,
      subtext:
        summary.todayFollowupsCount > 0
          ? `${summary.todayFollowupsCount} scheduled today`
          : summary.overdueFollowups > 0
            ? `${summary.overdueFollowups} overdue`
            : 'Queue up to date',
      subTone:
        summary.overdueFollowups > 0
          ? 'text-[#D97706] dark:text-[#FBBF24]'
          : 'text-[#667085] dark:text-[#98A2B3]',
    },
    {
      title: 'Converted',
      value: summary.convertedLeads,
      to: '/crm/converted-leads',
      icon: Award,
      accent: false,
      subtext: `${summary.conversionRate}% conversion rate`,
      subTone: 'text-[#16A34A] dark:text-[#4ADE80]',
    },
    {
      title: 'Lost Leads',
      value: summary.lostLeads,
      to: '/crm/lost-leads',
      icon: UserX,
      accent: false,
      subtext: `${summary.lossRate}% loss rate`,
      subTone: 'text-[#DC2626] dark:text-[#F87171]',
    },
  ];

  const reps = (dashboardData?.reps || []).filter(
    (rep: any) => isAdmin || !['Admin', 'Super Admin'].includes(rep.role)
  );

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-8">
      {/* 1. Unified 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const TrendIcon = card.trendIcon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/60 dark:hover:border-[#FB923C]/50 rounded-xl p-5 shadow-clean hover:shadow-clean-md transition-all duration-150 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
                  {card.title}
                </span>
                <div
                  className={`w-8 h-8 rounded-[8px] flex items-center justify-center border transition-colors ${
                    card.accent
                      ? 'bg-[#FFF1E8] text-[#EA580C] border-[#FFC299]/60 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30'
                      : 'bg-[#F8F8F7] text-[#343B46] border-[#E5E5E3] group-hover:bg-[#FFF1E8] group-hover:text-[#EA580C] group-hover:border-[#FFC299]/60 dark:bg-[#171B22] dark:text-[#98A2B3] dark:border-[#343B46] dark:group-hover:text-[#FB923C]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-[28px] leading-none font-bold tracking-tight tabular-nums ${
                      card.accent
                        ? 'text-[#EA580C] dark:text-[#FB923C]'
                        : 'text-[#20252E] dark:text-[#F8F8F7]'
                    }`}
                  >
                    {isLoading ? '—' : Number(card.value || 0).toLocaleString('en-IN')}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#98A2B3] opacity-0 group-hover:opacity-100 group-hover:text-[#EA580C] transition-opacity" />
                </div>

                <div className={`mt-2 flex items-center gap-1 text-[11px] font-medium truncate ${card.subTone}`}>
                  {TrendIcon && <TrendIcon className="h-3 w-3 flex-shrink-0" />}
                  <span className="truncate">{card.subtext}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 2. Main Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 Cols: CRM Lifecycle Velocity & Trends */}
        <Card padding="lg" className="lg:col-span-2 flex flex-col justify-between space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[7px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
                  <Target className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
                  CRM Lifecycle Velocity &amp; Trends
                </h3>
              </div>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1">
                6-month progression across inbound leads, open deals, follow-ups, and conversions.
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F8F8F7] dark:bg-[#171B22] p-1 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartView('area')}
                className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                  chartView === 'area'
                    ? 'bg-white dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] shadow-xs border border-[#E5E5E3] dark:border-[#343B46]'
                    : 'text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]'
                }`}
              >
                Area Trend
              </button>
              <button
                type="button"
                onClick={() => setChartView('bar')}
                className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-colors ${
                  chartView === 'bar'
                    ? 'bg-white dark:bg-[#20252E] text-[#20252E] dark:text-[#F8F8F7] shadow-xs border border-[#E5E5E3] dark:border-[#343B46]'
                    : 'text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]'
                }`}
              >
                Column Bars
              </button>
            </div>
          </div>

          <div className="h-72 sm:h-80 w-full rounded-[10px] bg-[#F8F8F7]/60 dark:bg-[#171B22]/50 border border-[#E5E5E3]/70 dark:border-[#343B46]/70 p-3">
            {isLoading ? (
              <LoadingState label="Loading trend analytics..." />
            ) : monthlyTrends.length === 0 ? (
              <EmptyState
                icon={<Target className="h-5 w-5" />}
                title="No trend data available"
                description="Monthly lead activity will appear here once leads are recorded."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartView === 'area' ? (
                  <AreaChart data={monthlyTrends} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradOrangePrimary" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EA580C" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#EA580C" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="gradGraphite" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#20252E" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#20252E" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="gradOrangeSoft" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FB923C" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#FB923C" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E5E5E3"
                      className="dark:opacity-20"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      stroke="#667085"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#667085"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltipContent />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: '11px', fontWeight: 500, paddingTop: '10px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="leads"
                      name="Total Leads"
                      stroke="#EA580C"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#gradOrangePrimary)"
                    />
                    <Area
                      type="monotone"
                      dataKey="open"
                      name="Open Leads"
                      stroke="#343B46"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradGraphite)"
                    />
                    <Area
                      type="monotone"
                      dataKey="followups"
                      name="Follow-ups"
                      stroke="#FB923C"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradOrangeSoft)"
                    />
                    <Area
                      type="monotone"
                      dataKey="converted"
                      name="Converted"
                      stroke="#16A34A"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                    <Area
                      type="monotone"
                      dataKey="lost"
                      name="Lost"
                      stroke="#DC2626"
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                      fillOpacity={0}
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={monthlyTrends} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#E5E5E3"
                      className="dark:opacity-20"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      stroke="#667085"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#667085"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltipContent />} />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: '11px', fontWeight: 500, paddingTop: '10px' }}
                    />
                    <Bar dataKey="leads" name="Total Leads" fill="#EA580C" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="open" name="Open Leads" fill="#343B46" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="followups" name="Follow-ups" fill="#FB923C" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="converted" name="Converted" fill="#16A34A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lost" name="Lost" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Right 1 Col: Pipeline Distribution Donut */}
        <Card padding="lg" className="flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
                Pipeline Distribution
              </h3>
              <Badge tone="orange">Active Funnel</Badge>
            </div>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1">
              Breakdown across qualification and deal stages.
            </p>
          </div>

          <div className="h-52 w-full flex items-center justify-center relative">
            {isLoading ? (
              <LoadingState label="Loading funnel..." />
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={84}
                      paddingAngle={2.5}
                      dataKey="value"
                      stroke="none"
                    >
                      {statusBreakdown.map((entry: any, index: number) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={STATUS_COLORS[entry.name] || '#98A2B3'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltipContent />} />
                  </PieChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[11px] font-medium text-[#667085] dark:text-[#98A2B3]">
                    Total Leads
                  </span>
                  <span className="text-2xl font-bold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                    {summary.totalLeads}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-3 border-t border-[#E5E5E3] dark:border-[#343B46]">
            {statusBreakdown.slice(0, 8).map((st: any) => (
              <div key={st.name} className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[st.name] || '#98A2B3' }}
                  />
                  <span className="text-[#667085] dark:text-[#98A2B3] truncate font-medium">
                    {st.name}
                  </span>
                </div>
                <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                  {st.value}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 3. Sales Team Performance Table (Admin & Manager) */}
      {isPrivileged && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[#E5E5E3] dark:border-[#343B46]">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#EA580C]" />
                <span>Sales Team Performance &amp; Conversion Velocity</span>
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
                Live breakdown of assigned leads, active pipeline, conversions, and win rate.
              </p>
            </div>

            <Link
              to="/admin/assignment"
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] inline-flex items-center gap-0.5"
            >
              <span>Manage Allocation Rules</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] font-semibold text-[11px] uppercase tracking-wider border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-center">Assigned</th>
                  <th className="py-3 px-4 text-center">Open</th>
                  <th className="py-3 px-4 text-center">Converted</th>
                  <th className="py-3 px-4 text-center">Lost</th>
                  <th className="py-3 px-4 text-right">Win Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7}>
                      <LoadingState label="Loading team metrics..." />
                    </td>
                  </tr>
                ) : reps.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={<Users className="h-5 w-5" />}
                        title="No team performance records yet"
                        description="Assigned rep statistics will appear once leads are allocated."
                      />
                    </td>
                  </tr>
                ) : (
                  reps.map((rep: any, idx: number) => (
                    <tr
                      key={rep.user?._id || idx}
                      className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#20252E] dark:bg-[#343B46] text-white flex items-center justify-center font-semibold text-[11px] flex-shrink-0">
                            {rep.user?.firstName?.charAt(0)}
                            {rep.user?.lastName?.charAt(0)}
                          </div>
                          <span>
                            {rep.user?.firstName} {rep.user?.lastName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">{getRoleBadge(rep.role)}</td>
                      <td className="py-3 px-4 text-center font-semibold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
                        {rep.workload?.totalAssigned || 0}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                        {rep.workload?.openLeads || 0}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-[#16A34A] dark:text-[#4ADE80] tabular-nums">
                        {rep.workload?.convertedLeads || 0}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-[#DC2626] dark:text-[#F87171] tabular-nums">
                        {rep.workload?.lostLeads || 0}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Badge tone="success" className="tabular-nums">
                          {rep.workload?.conversionRate || 0}%
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 4. Secondary Analytics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Follow-up Channel Execution */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-[#EA580C]" />
                <span>Follow-up Channel Execution</span>
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
                Touchpoints logged across verified communication channels.
              </p>
            </div>
            <Link
              to="/crm/followups"
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] inline-flex items-center gap-0.5"
            >
              <span>Planner</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="h-52 w-full rounded-[10px] bg-[#F8F8F7]/60 dark:bg-[#171B22]/50 border border-[#E5E5E3]/70 dark:border-[#343B46]/70 p-3">
            {isLoading ? (
              <LoadingState label="Loading channel data..." />
            ) : channelBreakdown.length === 0 ? (
              <EmptyState
                icon={<PhoneCall className="h-5 w-5" />}
                title="No outreach touchpoints"
                description="Follow-up logs by channel will appear here."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={channelBreakdown}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 24, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#E5E5E3"
                    className="dark:opacity-20"
                  />
                  <XAxis
                    type="number"
                    stroke="#667085"
                    fontSize={11}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="channel"
                    stroke="#667085"
                    fontSize={11}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={false}
                    width={95}
                  />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" name="Touchpoints" radius={[0, 6, 6, 0]} barSize={20}>
                    {channelBreakdown.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Pipeline Health & Lost Leads Diagnostics */}
        <Card padding="lg" className="space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-2">
                <UserX className="h-4 w-4 text-[#DC2626]" />
                <span>Lost Leads &amp; Revenue Recovery</span>
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-0.5">
                Closed-lost volume and live revenue performance indicators.
              </p>
            </div>
            <Link
              to="/crm/lost-leads"
              className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] inline-flex items-center gap-0.5"
            >
              <span>View Lost</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-[10px] bg-[#FEF2F2]/70 dark:bg-[#DC2626]/10 border border-[#FECACA] dark:border-[#DC2626]/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[8px] bg-white dark:bg-[#20252E] border border-[#FECACA] dark:border-[#DC2626]/30 text-[#DC2626] dark:text-[#F87171] flex items-center justify-center font-bold text-sm tabular-nums">
                  {summary.lostLeads}
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                    Archived Lost Prospects
                  </h4>
                  <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] mt-0.5">
                    Pipeline drop-off rate is {summary.lossRate}% across {summary.totalLeads} leads
                  </p>
                </div>
              </div>
              <Link
                to="/crm/lost-leads"
                className="h-8 px-3 rounded-[8px] bg-[#20252E] hover:bg-[#343B46] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white font-semibold text-xs inline-flex items-center transition-colors flex-shrink-0"
              >
                Review
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-[10px] bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <span className="text-[11px] text-[#667085] dark:text-[#98A2B3] font-medium">
                  Won Revenue
                </span>
                <div className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7] mt-1 tabular-nums">
                  ₹{Number(summary.wonRevenue || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                <span className="text-[11px] text-[#667085] dark:text-[#98A2B3] font-medium">
                  Completed Follow-ups
                </span>
                <div className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7] mt-1 tabular-nums">
                  {summary.completedFollowups || 0}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
