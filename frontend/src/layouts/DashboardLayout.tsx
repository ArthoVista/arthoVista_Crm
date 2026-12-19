import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Navigate, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import {
  LayoutDashboard, Users, Settings, LogOut, Menu, X,
  Building2, Sun, Moon, UserCheck, Award, Smartphone,
  ShieldCheck, Plus, Sparkles, PanelLeftClose, PanelLeftOpen,
  GitBranch, PhoneCall, Bug, Clock, CalendarOff, CalendarDays,
  Megaphone, Upload, ChevronDown, Check, FileText
} from 'lucide-react';
import { SuccessToolModal } from '../features/loanscheme/components/SuccessToolModal';
import { ReportIssueModal } from '../features/issues/components/ReportIssueModal';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  role: string;
  badge?: string | null;
}

interface NavSection {
  label: string | null;
  items: NavItem[];
}

const getPageMeta = (pathname: string): { title: string; subtitle: string } => {
  if (pathname === '/dashboard') {
    return {
      title: 'Sales Overview',
      subtitle: 'Pipeline velocity, lead conversion, and team performance',
    };
  }
  if (pathname.startsWith('/crm/leads/')) {
    return {
      title: 'Lead Workspace',
      subtitle: 'Contact timeline, follow-ups, notes, and deal conversion',
    };
  }
  if (pathname === '/crm/open-leads') {
    return {
      title: 'Open Leads',
      subtitle: 'Active opportunities currently in qualification and outreach',
    };
  }
  if (pathname === '/crm/converted-leads') {
    return {
      title: 'Converted Leads',
      subtitle: 'Won deals, billing status, and customer handoffs',
    };
  }
  if (pathname === '/crm/lost-leads') {
    return {
      title: 'Lost Leads',
      subtitle: 'Closed-lost opportunities and reactivation queue',
    };
  }
  if (pathname === '/crm/today-leads' || pathname === '/crm/today-assigned-leads') {
    return {
      title: "Today's Assigned Leads",
      subtitle: 'Freshly assigned leads requiring immediate first touch',
    };
  }
  if (pathname.startsWith('/crm/leads')) {
    return {
      title: 'Lead Management',
      subtitle: 'Track, filter, call, and progress your sales pipeline',
    };
  }
  if (pathname === '/crm/bulk-upload') {
    return {
      title: 'Bulk Lead Import',
      subtitle: 'Upload CSV or Excel sheets with column mapping and deduplication',
    };
  }
  if (pathname === '/crm/followups' || pathname === '/crm/follow-up') {
    return {
      title: 'Follow-Up Planner',
      subtitle: 'Scheduled calls, WhatsApp touchpoints, and overdue actions',
    };
  }
  if (pathname === '/crm/mobile-sync' || pathname === '/admin/mobile-sync') {
    return {
      title: 'Mobile SIM Sync',
      subtitle: 'Live device call logs, talk-time analytics, and companion apps',
    };
  }
  if (pathname === '/proposal-maker/proposals') {
    return {
      title: 'Proposal Maker · All Proposals',
      subtitle: 'Search, filter, duplicate, and manage commercial proposals',
    };
  }
  if (pathname === '/proposal-maker/create') {
    return {
      title: 'Proposal Maker · Create Proposal',
      subtitle: 'Configure client scope, service pricing, GST, and deliverables',
    };
  }
  if (pathname === '/proposal-maker/templates') {
    return {
      title: 'Proposal Maker · Templates',
      subtitle: 'Standardized ArthoVista proposal blueprints and previews',
    };
  }
  if (pathname === '/proposal-maker/services') {
    return {
      title: 'Proposal Maker · Services & Pricing',
      subtitle: 'Manage service categories, configurable sample pricing, and GST rules',
    };
  }
  if (pathname === '/proposal-maker/approvals') {
    return {
      title: 'Proposal Maker · Approval Requests',
      subtitle: 'Internal discount and commercial review queue',
    };
  }
  if (pathname === '/proposal-maker/settings') {
    return {
      title: 'Proposal Maker · Settings',
      subtitle: 'Company branding, numbering format, validity, and default terms',
    };
  }
  if (pathname === '/proposal-maker' || pathname.startsWith('/proposal-maker/')) {
    return {
      title: 'Proposal Maker',
      subtitle: 'Dedicated commercial proposal workspace, templates, and analytics',
    };
  }
  if (pathname === '/accounting/quotations/new' || pathname.startsWith('/accounting/quotations/')) {
    return {
      title: 'Quotation Builder',
      subtitle: 'Configure line items, taxes, and export client proposals',
    };
  }
  if (pathname === '/accounting/quotations') {
    return {
      title: 'Quotations',
      subtitle: 'Manage client proposals and convert accepted quotes to invoices',
    };
  }
  if (pathname === '/crm/ot-pipeline' || pathname === '/accounting/ot-pipeline') {
    return {
      title: 'OT Pipeline',
      subtitle: 'Operations tracking, document verification, and fulfilment stages',
    };
  }
  if (pathname === '/accounting/invoices/new') {
    return {
      title: 'Create Invoice',
      subtitle: 'Issue GST-compliant billing documents and payment schedules',
    };
  }
  if (pathname.startsWith('/accounting/invoices/')) {
    return {
      title: 'Invoice Detail',
      subtitle: 'Payment ledger, status updates, and printable tax invoice',
    };
  }
  if (pathname === '/accounting/invoices') {
    return {
      title: 'Invoices & Billing',
      subtitle: 'Sales ledger, collected revenue, and outstanding receivables',
    };
  }
  if (pathname === '/crm/issues' || pathname === '/issues') {
    return {
      title: 'Issue Reports',
      subtitle: 'Track bugs, feature requests, and resolution status',
    };
  }
  if (pathname === '/hrms/attendance') {
    return {
      title: 'My Attendance',
      subtitle: 'Daily check-in, geofenced verification, and monthly calendar',
    };
  }
  if (pathname === '/hrms/leaves') {
    return {
      title: 'My Leaves',
      subtitle: 'Leave quotas, applications, and approval history',
    };
  }
  if (pathname === '/hrms/holidays-events') {
    return {
      title: 'Holidays & Events',
      subtitle: 'Company holiday schedule and upcoming team events',
    };
  }
  if (pathname === '/hrms/announcements') {
    return {
      title: 'Announcements',
      subtitle: 'Company broadcasts, HR notices, and policy updates',
    };
  }
  if (pathname === '/hr') {
    return {
      title: 'HR Calling',
      subtitle: 'Candidate outreach pipeline and call activity logs',
    };
  }
  if (pathname === '/admin/assignment') {
    return {
      title: 'Lead Assignment',
      subtitle: 'Team roster, workload allocation, and round-robin rules',
    };
  }
  if (pathname === '/admin/integrations') {
    return {
      title: 'Integration Hub',
      subtitle: 'JustDial, IndiaMART, VoIP dialers, WhatsApp, and SMTP relays',
    };
  }
  if (pathname === '/crm/success-tool' || pathname === '/tools/success-toolkit') {
    return {
      title: 'Success Tool',
      subtitle: 'Government schemes, loan comparisons, and eligibility toolkit',
    };
  }
  if (pathname === '/settings') {
    return {
      title: 'System Settings',
      subtitle: 'Workspace preferences, messaging channels, and relay configuration',
    };
  }
  return {
    title: 'ArthoVista CRM',
    subtitle: 'Enterprise Sales & Operations Workspace',
  };
};

export const DashboardLayout: React.FC = () => {
  const {
    isAuthenticated,
    user,
    organizations,
    activeOrganizationId,
    setActiveOrganizationId,
    logout,
  } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showReportIssueModal, setShowReportIssueModal] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const orgMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('artha_sidebar_collapsed') === 'true';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('artha_theme') as 'light' | 'dark') || 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('artha_theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (orgMenuRef.current && !orgMenuRef.current.contains(e.target as Node)) {
        setOrgMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrgMenuOpen(false);
        setProfileMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (organizations.length === 0) {
    return <Navigate to="/onboarding" replace />;
  }

  const activeOrg = organizations.find((org) => org.id === activeOrganizationId) || organizations[0];
  const activeRole =
    activeOrg?.role ||
    (user?.email === 'shivam.arthaventures@gmail.com' ? 'Admin' : 'Sale Executive');

  const isAdmin =
    ['Admin', 'Super Admin'].includes(activeRole) ||
    user?.email === 'shivam.arthaventures@gmail.com';
  const isManager = isAdmin || activeRole === 'Manager';
  const isFinance = activeRole === 'Finance' || activeRole?.toLowerCase().includes('finance');
  const isOperation =
    ['Operation', 'Operations'].includes(activeRole) ||
    activeRole?.toLowerCase().includes('operat');
  const hasOTAccess = isManager || isFinance || isOperation;
  const isHR =
    ['HR', 'HR Executive', 'HR Caller', 'HR Specialist', 'HR Manager'].includes(activeRole) ||
    activeRole?.toLowerCase().includes('hr');
  const hasHRAccess = isManager || isHR;
  const isPrivileged = isManager;
  const isTeamLeader = isManager;

  const formattedRoleLabel =
    activeRole === 'Admin' || activeRole === 'Super Admin'
      ? 'Admin'
      : activeRole === 'Manager'
        ? 'Manager'
        : activeRole === 'Finance'
          ? 'Finance'
          : activeRole === 'Operation' || activeRole === 'Operations'
            ? 'Operations'
            : activeRole || 'Sale Executive';

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('artha_sidebar_collapsed', String(next));
      return next;
    });
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navigationSections: NavSection[] = [
    {
      label: null,
      items: [{ name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, role: 'all' }],
    },
    {
      label: 'Sales & Pipeline',
      items: [
        { name: 'Lead Management', path: '/crm/leads', icon: Users, role: 'all' },
        { name: 'Mobile SIM Sync', path: '/crm/mobile-sync', icon: Smartphone, role: 'all', badge: 'Live' },
      ],
    },
    {
      label: 'Commercial',
      items: [
        { name: 'Quotations', path: '/accounting/quotations', icon: Award, role: 'all' },
        { name: 'Proposal Maker', path: '/proposal-maker', icon: FileText, role: 'all' },
        { name: 'OT Pipeline', path: '/crm/ot-pipeline', icon: GitBranch, role: 'ot' },
        { name: 'Invoices & Billing', path: '/accounting/invoices', icon: Building2, role: 'all' },
        { name: 'Issue Reports', path: '/crm/issues', icon: Bug, role: 'all', badge: 'Live' },
      ],
    },
    {
      label: 'Workspace & HR',
      items: [
        { name: 'My Attendance', path: '/hrms/attendance', icon: Clock, role: 'all' },
        { name: 'My Leaves', path: '/hrms/leaves', icon: CalendarOff, role: 'all' },
        { name: 'Holidays & Events', path: '/hrms/holidays-events', icon: CalendarDays, role: 'all' },
        { name: 'Announcements', path: '/hrms/announcements', icon: Megaphone, role: 'all' },
        { name: 'HR Calling', path: '/hr', icon: PhoneCall, role: 'hr', badge: 'Live' },
      ],
    },
    {
      label: 'Administration',
      items: [
        { name: 'Lead Assignment', path: '/admin/assignment', icon: UserCheck, role: 'teamlead' },
        { name: 'Integration Hub', path: '/admin/integrations', icon: ShieldCheck, role: 'admin' },
        { name: 'System Settings', path: '/settings', icon: Settings, role: 'admin' },
      ],
    },
  ];

  const hasAccess = (requiredRole?: string) => {
    if (!requiredRole || requiredRole === 'all') return true;
    if (requiredRole === 'ot') return hasOTAccess;
    if (requiredRole === 'hr') return hasHRAccess;
    if (requiredRole === 'admin') return isManager;
    if (requiredRole === 'manager') return isManager;
    if (requiredRole === 'teamlead') return isTeamLeader;
    return false;
  };

  const isRouteActive = (itemPath: string) => {
    if (itemPath === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    if (itemPath === '/proposal-maker') {
      return (
        location.pathname === '/proposal-maker' ||
        location.pathname.startsWith('/proposal-maker/')
      );
    }
    if (itemPath === '/crm/issues') {
      return location.pathname === '/crm/issues' || location.pathname === '/issues';
    }
    if (itemPath === '/crm/leads') {
      return (
        location.pathname === '/crm/leads' ||
        location.pathname.startsWith('/crm/leads/') ||
        location.pathname === '/crm/today-leads' ||
        location.pathname === '/crm/today-assigned-leads' ||
        location.pathname === '/crm/open-leads' ||
        location.pathname === '/crm/followups' ||
        location.pathname === '/crm/follow-up' ||
        location.pathname === '/crm/converted-leads' ||
        location.pathname === '/crm/lost-leads' ||
        location.pathname === '/crm/bulk-upload'
      );
    }
    return location.pathname === itemPath || location.pathname.startsWith(itemPath);
  };

  const pageMeta = getPageMeta(location.pathname);

  const now = new Date();
  const hour = now.getHours();
  const greetingText = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const rawFirst = user?.firstName?.trim() || 'Team';
  const displayFirstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  const formattedDate = now.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const userInitials = `${(user?.firstName || 'U').charAt(0)}${(user?.lastName || '').charAt(0)}`.toUpperCase();

  const renderNavSection = (section: NavSection, sIdx: number, isCollapsed = false) => {
    const visibleItems = section.items.filter((sub) => hasAccess(sub.role));
    if (visibleItems.length === 0) return null;

    return (
      <div key={sIdx} className="space-y-0.5">
        {!isCollapsed && section.label ? (
          <div className="px-2.5 pt-3.5 pb-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-[#98A2B3] dark:text-[#667085]">
              {section.label}
            </span>
          </div>
        ) : sIdx > 0 ? (
          <div className="my-2 border-t border-[#E5E5E3] dark:border-[#343B46] mx-2" />
        ) : null}

        <div className="space-y-0.5">
          {visibleItems.map((sub) => {
            const Icon = sub.icon;
            const active = isRouteActive(sub.path);

            if (isCollapsed) {
              return (
                <Link
                  key={sub.path}
                  to={sub.path}
                  onClick={() => setMobileOpen(false)}
                  title={sub.name}
                  className={`group relative flex items-center justify-center h-9 w-full rounded-[8px] transition-colors duration-150 ${
                    active
                      ? 'bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]'
                      : 'text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#20252E]'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#EA580C]" />
                  )}
                  <Icon className="h-4 w-4 flex-shrink-0" />
                  {sub.badge && (
                    <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
                  )}
                </Link>
              );
            }

            return (
              <Link
                key={sub.path}
                to={sub.path}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center justify-between px-2.5 h-9 rounded-[8px] text-[13px] transition-colors duration-150 ${
                  active
                    ? 'bg-[#FFF1E8] text-[#20252E] font-semibold dark:bg-[#EA580C]/15 dark:text-[#F8F8F7]'
                    : 'text-[#667085] font-medium hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#20252E]'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#EA580C]" />
                )}
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 flex-shrink-0 transition-colors ${
                      active
                        ? 'text-[#EA580C] dark:text-[#FB923C]'
                        : 'text-[#667085] group-hover:text-[#20252E] dark:text-[#98A2B3] dark:group-hover:text-[#F8F8F7]'
                    }`}
                  />
                  <span className="truncate">{sub.name}</span>
                </div>

                {sub.badge && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                      active
                        ? 'bg-white/90 text-[#EA580C] border-[#FFC299]/80 dark:bg-[#20252E] dark:text-[#FB923C] dark:border-[#EA580C]/40'
                        : 'bg-[#F8F8F7] text-[#16A34A] border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/30'
                    }`}
                  >
                    {sub.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  const renderOrgSwitcher = (isCollapsed = false) => {
    if (isCollapsed) {
      return (
        <div
          className="h-9 w-full rounded-[8px] bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-center text-[#20252E] dark:text-[#F8F8F7]"
          title={activeOrg?.name || 'ArthoVista CRM'}
        >
          <Building2 className="h-4 w-4 text-[#667085] dark:text-[#98A2B3]" />
        </div>
      );
    }

    const hasMultipleOrgs = organizations.length > 1;

    return (
      <div className="relative" ref={orgMenuRef}>
        <button
          type="button"
          onClick={() => hasMultipleOrgs && setOrgMenuOpen((prev) => !prev)}
          className={`w-full px-2.5 py-2 rounded-[8px] bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-between gap-2 text-left transition-colors ${
            hasMultipleOrgs
              ? 'hover:border-[#D0D5DD] dark:hover:border-[#475467] cursor-pointer'
              : 'cursor-default'
          }`}
          aria-expanded={hasMultipleOrgs ? orgMenuOpen : undefined}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[#20252E] dark:bg-[#343B46] text-white flex items-center justify-center flex-shrink-0 text-[11px] font-bold">
              {(activeOrg?.name || 'AV').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                  {activeOrg?.name || 'ArthoVista CRM'}
                </p>
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] flex-shrink-0" />
              </div>
              <p className="text-[10px] text-[#667085] dark:text-[#98A2B3] truncate">
                {formattedRoleLabel} Workspace
              </p>
            </div>
          </div>
          {hasMultipleOrgs && (
            <ChevronDown className="h-3.5 w-3.5 text-[#667085] flex-shrink-0" />
          )}
        </button>

        {hasMultipleOrgs && orgMenuOpen && (
          <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px] shadow-clean-lg p-1 space-y-0.5">
            {organizations.map((org) => {
              const selected = org.id === activeOrg?.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    setActiveOrganizationId(org.id);
                    setOrgMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] flex items-center justify-between text-xs transition-colors ${
                    selected
                      ? 'bg-[#FFF1E8] text-[#EA580C] font-semibold dark:bg-[#EA580C]/15 dark:text-[#FB923C]'
                      : 'text-[#20252E] dark:text-[#E5E5E3] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]'
                  }`}
                >
                  <span className="truncate">{org.name}</span>
                  {selected && <Check className="h-3.5 w-3.5 flex-shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen flex overflow-hidden bg-[#F8F8F7] dark:bg-[#171B22] text-[#20252E] dark:text-[#F8F8F7] font-sans antialiased">
      {/* 1. Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-shrink-0">
        <div
          className={`flex flex-col border-r border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] transition-[width] duration-200 ease-out ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[252px]'
          }`}
        >
          {/* Top: ArthoVista Logo + CRM Label + Collapse Toggle */}
          <div
            className={`h-16 flex items-center border-b border-[#E5E5E3] dark:border-[#343B46] flex-shrink-0 ${
              sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
            }`}
          >
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 min-w-0 group"
              title={sidebarCollapsed ? 'ArthoVista CRM' : undefined}
            >
              <div className="w-8 h-8 rounded-[8px] bg-[#20252E] dark:bg-[#272D37] border border-[#343B46]/20 dark:border-[#343B46] flex items-center justify-center p-1 flex-shrink-0">
                <img
                  src="/logo.png"
                  alt="ArthoVista"
                  className="w-full h-full object-contain"
                />
              </div>
              {!sidebarCollapsed && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-[15px] text-[#20252E] dark:text-[#F8F8F7] tracking-tight truncate">
                    ArthoVista
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FFF1E8] text-[#EA580C] border border-[#FFC299]/70 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30">
                    CRM
                  </span>
                </div>
              )}
            </Link>

            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1.5 rounded-[7px] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#20252E] transition-colors"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {sidebarCollapsed && (
            <div className="px-2.5 pt-2.5 flex justify-center">
              <button
                type="button"
                onClick={toggleSidebar}
                className="w-full h-8 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] text-[#667085] hover:text-[#EA580C] dark:text-[#98A2B3] dark:hover:text-[#FB923C] flex items-center justify-center transition-colors"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Organization Switcher & Navigation */}
          <div className={`flex-1 flex flex-col overflow-y-auto py-3 space-y-3 ${sidebarCollapsed ? 'px-2.5' : 'px-3'}`}>
            {renderOrgSwitcher(sidebarCollapsed)}

            <nav className="flex-1 space-y-1" aria-label="Main Navigation">
              {navigationSections.map((section, idx) =>
                renderNavSection(section, idx, sidebarCollapsed)
              )}
            </nav>
          </div>

          {/* Bottom: User Profile + Logout */}
          <div
            className={`border-t border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7]/60 dark:bg-[#171B22] flex-shrink-0 ${
              sidebarCollapsed ? 'p-2.5' : 'p-3'
            }`}
          >
            {!sidebarCollapsed ? (
              <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-[8px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-[#20252E] dark:bg-[#343B46] text-white flex items-center justify-center font-semibold text-xs">
                      {userInitials}
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] border-2 border-white dark:border-[#171B22]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-[10px] font-medium text-[#667085] dark:text-[#98A2B3] truncate">
                      {formattedRoleLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-1.5 rounded-[7px] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-[#98A2B3] dark:hover:text-[#F87171] dark:hover:bg-[#DC2626]/15 transition-colors flex-shrink-0"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-0.5">
                <div
                  className="relative"
                  title={`${user?.firstName} ${user?.lastName} (${formattedRoleLabel})`}
                >
                  <div className="w-8 h-8 rounded-full bg-[#20252E] dark:bg-[#343B46] text-white flex items-center justify-center font-semibold text-xs">
                    {userInitials}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] border-2 border-white dark:border-[#171B22]" />
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-1.5 rounded-[7px] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-[#98A2B3] dark:hover:text-[#F87171] dark:hover:bg-[#DC2626]/15 transition-colors"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* 2. Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-[#171B22]/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-[280px] w-full bg-white dark:bg-[#171B22] border-r border-[#E5E5E3] dark:border-[#343B46] shadow-clean-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#20252E] flex items-center justify-center p-1">
                  <img src="/logo.png" alt="ArthoVista" className="w-full h-full object-contain" />
                </div>
                <span className="font-bold text-[15px] text-[#20252E] dark:text-[#F8F8F7]">
                  ArthoVista
                </span>
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#FFF1E8] text-[#EA580C] border border-[#FFC299]/70">
                  CRM
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-[7px] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#20252E]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 flex flex-col overflow-y-auto px-3 py-3 space-y-3">
              {renderOrgSwitcher(false)}
              <nav className="flex-1 space-y-1" aria-label="Mobile Main Navigation">
                {navigationSections.map((section, idx) => renderNavSection(section, idx, false))}
              </nav>
            </div>

            <div className="border-t border-[#E5E5E3] dark:border-[#343B46] p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#20252E] dark:bg-[#343B46] text-white flex items-center justify-center font-semibold text-xs flex-shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-[10px] text-[#667085] dark:text-[#98A2B3] truncate">
                    {formattedRoleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 rounded-[7px] text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:text-[#98A2B3] dark:hover:text-[#F87171]"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Main Workspace Area */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Clean Top Header Bar */}
        <header className="h-16 flex items-center justify-between gap-4 bg-white dark:bg-[#20252E] border-b border-[#E5E5E3] dark:border-[#343B46] px-4 sm:px-6 z-20 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-[#20252E] dark:text-[#F8F8F7] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-sm sm:text-[15px] font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight truncate">
                  {pageMeta.title}
                </h2>
                <span className="hidden lg:inline-block h-3.5 w-px bg-[#E5E5E3] dark:bg-[#343B46]" />
                <span className="hidden lg:inline-block text-xs text-[#667085] dark:text-[#98A2B3] truncate">
                  {greetingText}, {displayFirstName} · {formattedDate}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-[#667085] dark:text-[#98A2B3] truncate">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowSuccessModal(true)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-[8px] bg-[#FFF1E8] hover:bg-[#FFE0CC] text-[#EA580C] border border-[#FFC299]/70 dark:bg-[#EA580C]/15 dark:hover:bg-[#EA580C]/25 dark:text-[#FB923C] dark:border-[#EA580C]/30 text-xs font-semibold transition-colors"
              title="Open Success Tool"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Success Tool</span>
            </button>

            {isPrivileged && (
              <Link
                to="/crm/bulk-upload"
                className="hidden lg:inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-white hover:bg-[#F8F8F7] text-[#20252E] border border-[#E5E5E3] dark:bg-[#171B22] dark:hover:bg-[#272D37] dark:text-[#F8F8F7] dark:border-[#343B46] text-xs font-semibold transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-[#667085] dark:text-[#98A2B3]" />
                <span>Bulk Upload</span>
              </Link>
            )}

            {isPrivileged && (
              <button
                type="button"
                onClick={() => {
                  if (location.pathname.startsWith('/crm/leads')) {
                    window.dispatchEvent(new CustomEvent('open-new-lead-modal'));
                  } else {
                    navigate('/crm/leads?action=new');
                  }
                }}
                className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors shadow-xs"
                title="Create New Lead"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Lead</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="h-8 w-8 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-[#667085] hover:text-[#20252E] hover:bg-[#F8F8F7] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] dark:hover:bg-[#272D37] flex items-center justify-center transition-colors"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-[#FB923C]" />
              )}
            </button>

            {/* User Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="h-8 pl-1.5 pr-2 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37] flex items-center gap-2 transition-colors"
                aria-expanded={profileMenuOpen}
                aria-label="User menu"
              >
                <span className="w-5 h-5 rounded-full bg-[#20252E] dark:bg-[#EA580C] text-white text-[10px] font-semibold flex items-center justify-center">
                  {userInitials}
                </span>
                <span className="hidden md:inline text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] max-w-[100px] truncate">
                  {displayFirstName}
                </span>
                <ChevronDown className="h-3 w-3 text-[#667085] dark:text-[#98A2B3]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px] shadow-clean-lg p-1.5 z-30">
                  <div className="px-2.5 py-2 border-b border-[#E5E5E3] dark:border-[#343B46] mb-1">
                    <p className="text-xs font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] truncate">
                      {user?.email}
                    </p>
                    <span className="mt-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFF1E8] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]">
                      {formattedRoleLabel}
                    </span>
                  </div>

                  {isManager && (
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-[#20252E] dark:text-[#E5E5E3] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#667085]" />
                      <span>System Settings</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShowReportIssueModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-[#20252E] dark:text-[#E5E5E3] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37] text-left"
                  >
                    <Bug className="h-3.5 w-3.5 text-[#667085]" />
                    <span>Report an Issue</span>
                  </button>

                  <div className="my-1 border-t border-[#E5E5E3] dark:border-[#343B46]" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 text-left"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Scroll Content */}
        <main className="flex-1 overflow-y-auto bg-[#F8F8F7] dark:bg-[#171B22] p-4 sm:p-6">
          <Suspense
            fallback={
              <div className="flex items-center justify-center min-h-[40vh] w-full py-12">
                <div className="flex flex-col items-center space-y-2.5">
                  <div className="w-7 h-7 rounded-full border-2 border-[#E5E5E3] dark:border-[#343B46] border-t-[#EA580C] animate-spin" />
                  <p className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
                    Loading view...
                  </p>
                </div>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Success Tool Modal */}
      <SuccessToolModal isOpen={showSuccessModal} onClose={() => setShowSuccessModal(false)} />

      {/* Report Issue Modal */}
      <ReportIssueModal
        isOpen={showReportIssueModal}
        onClose={() => setShowReportIssueModal(false)}
      />
    </div>
  );
};
