import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export const AuthLayout: React.FC = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const organizations = useAuthStore((state) => state.organizations);

  if (isAuthenticated) {
    if (organizations.length === 0) {
      return <Navigate to="/onboarding" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen flex bg-[#F8F8F7] dark:bg-[#171B22] text-[#20252E] dark:text-[#F8F8F7]">
      {/* Left Column: Minimal Deep Graphite Branding Panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-[#171B22] border-r border-[#343B46] p-12 flex-col justify-between text-white relative overflow-hidden">
        {/* Subtle geometric grid */}
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #98A2B3 1px, transparent 1px), linear-gradient(to bottom, #98A2B3 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#EA580C]/15 blur-3xl pointer-events-none" />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#20252E] border border-[#343B46] flex items-center justify-center p-1.5">
            <img src="/logo.png" alt="ArthoVista" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight text-white">ArthoVista</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EA580C]/20 text-[#FB923C] border border-[#EA580C]/40">
                CRM
              </span>
            </div>
            <p className="text-[11px] text-[#98A2B3]">Enterprise Sales & Operations</p>
          </div>
        </div>

        {/* Value Proposition */}
        <div className="relative z-10 max-w-md space-y-5 my-auto">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#20252E] border border-[#343B46] text-[11px] font-medium text-[#FB923C]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
            <span>Unified Revenue, SIM Sync & Billing</span>
          </div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">
            The Operating System for Modern Consultancy & Sales Teams.
          </h1>
          <p className="text-sm text-[#98A2B3] leading-relaxed">
            Manage inbound leads, automated SIM call sync, proposals, OT operations, and GST invoicing from one focused workspace.
          </p>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-xs text-[#667085] flex items-center justify-between border-t border-[#343B46]/60 pt-5">
          <span>&copy; {new Date().getFullYear()} ArthoVista. All rights reserved.</span>
          <span>Enterprise Edition</span>
        </div>
      </div>

      {/* Right Column: Auth Form */}
      <div className="w-full lg:w-[54%] flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
};
