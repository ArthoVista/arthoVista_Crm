import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckSquare,
  FilePlus2,
  Files,
  FileText,
  GitCompare,
  Handshake,
  Layers,
  LayoutDashboard,
  Package,
  Settings,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../../../components/ui';
import { proposalMakerApi } from '../api/proposalMakerApi';
import { ProposalErrorBoundary } from './ProposalErrorBoundary';
import { getUnreadNotificationCount } from '../demo/proposalNotificationService';
import { loadPhase4State } from '../demo/proposalPhase4DemoStore';

interface WorkspaceNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  badgeCount?: number;
}

export const ProposalWorkspaceLayout: React.FC = () => {
  const { data: pendingApprovals = [] } = useQuery({
    queryKey: ['proposal-approvals', 'pending'],
    queryFn: () => proposalMakerApi.listApprovals('pending'),
    retry: false,
  });

  const navItems: WorkspaceNavItem[] = [
    { label: 'Overview', to: '/proposal-maker', icon: LayoutDashboard, end: true },
    { label: 'All Proposals', to: '/proposal-maker/proposals', icon: Files },
    { label: 'Create Proposal', to: '/proposal-maker/create', icon: FilePlus2 },
    { label: 'Templates', to: '/proposal-maker/templates', icon: Layers },
    { label: 'Services & Pricing', to: '/proposal-maker/services', icon: Package },
    {
      label: 'Approval Requests',
      to: '/proposal-maker/approvals',
      icon: CheckSquare,
      badgeCount: pendingApprovals.length,
    },
    {
      label: 'Demo Studio',
      to: '/proposal-maker/demo',
      icon: Sparkles,
    },
    {
      label: 'Follow-ups',
      to: '/proposal-maker/follow-ups',
      icon: CalendarClock,
    },
    {
      label: 'Negotiations',
      to: '/proposal-maker/negotiations',
      icon: Handshake,
    },
    {
      label: 'Comparisons',
      to: '/proposal-maker/comparisons',
      icon: GitCompare,
    },
    {
      label: 'Reports & BI',
      to: '/proposal-maker/reports',
      icon: BarChart3,
    },
    {
      label: 'Notifications',
      to: '/proposal-maker/notifications',
      icon: Bell,
      badgeCount: getUnreadNotificationCount(loadPhase4State()),
    },
    { label: 'Settings', to: '/proposal-maker/settings', icon: Settings },
  ];

  return (
    <div className="max-w-[1400px] mx-auto space-y-5 pb-10">
      <PageHeader
        title="Proposal Maker"
        subtitle="Dedicated commercial workspace for crafting, approving, versioning, and managing ArthoVista proposals."
        badge="Commercial Module"
        icon={<FileText className="h-4 w-4" />}
        actions={
          <Link
            to="/proposal-maker/create"
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors shadow-xs"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Create Proposal</span>
          </Link>
        }
      />

      {/* Dedicated Internal Workspace Navigation Bar */}
      <nav
        aria-label="Proposal Maker Workspace Navigation"
        className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-1.5 shadow-clean flex items-center gap-1 overflow-x-auto"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 h-9 px-3 rounded-[8px] text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#FFF1E8] text-[#EA580C] border border-[#FFC299]/70 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30'
                    : 'text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] border border-transparent dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#272D37]'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5 flex-shrink-0" />
              <span>{item.label}</span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#EA580C] text-white tabular-nums">
                  {item.badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Active Sub-page */}
      <ProposalErrorBoundary fallbackTitle="Unable to render Proposal Maker page">
        <Outlet />
      </ProposalErrorBoundary>
    </div>
  );
};
