import React from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Link2,
  MessageSquare,
  Send,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import { Badge, EmptyState } from '../../../components/ui';
import type {
  DemoActivityEvent,
  DemoActivityEventType,
} from '../demo/proposalDemoStore';

const EVENT_STYLE: Record<
  DemoActivityEventType,
  {
    icon: React.ComponentType<{ className?: string }>;
    tone: 'neutral' | 'orange' | 'graphite' | 'success' | 'warning' | 'danger' | 'info';
    bg: string;
    label: string;
  }
> = {
  proposal_created: { icon: FilePlus2, tone: 'neutral', bg: 'bg-[#F2F4F7] text-[#344054]', label: 'Created' },
  proposal_edited: { icon: Edit3, tone: 'info', bg: 'bg-[#EFF6FF] text-[#2563EB]', label: 'Edited' },
  pdf_generated: { icon: FileText, tone: 'orange', bg: 'bg-[#FFF1E8] text-[#EA580C]', label: 'PDF' },
  share_link_created: { icon: Link2, tone: 'info', bg: 'bg-[#EFF6FF] text-[#2563EB]', label: 'Shared' },
  share_link_revoked: { icon: ShieldOff, tone: 'danger', bg: 'bg-[#FEF2F2] text-[#DC2626]', label: 'Revoked' },
  share_dispatched: { icon: Send, tone: 'orange', bg: 'bg-[#FFF1E8] text-[#EA580C]', label: 'Demo Share' },
  client_viewed: { icon: Eye, tone: 'orange', bg: 'bg-[#FFF1E8] text-[#EA580C]', label: 'Viewed' },
  client_downloaded_pdf: { icon: Download, tone: 'info', bg: 'bg-[#EFF6FF] text-[#2563EB]', label: 'Downloaded' },
  client_requested_changes: { icon: MessageSquare, tone: 'warning', bg: 'bg-[#FFFBEB] text-[#D97706]', label: 'Change Req.' },
  client_accepted: { icon: CheckCircle2, tone: 'success', bg: 'bg-[#ECFDF3] text-[#16A34A]', label: 'Accepted' },
  client_rejected: { icon: XCircle, tone: 'danger', bg: 'bg-[#FEF2F2] text-[#DC2626]', label: 'Rejected' },
  proposal_expired: { icon: AlertCircle, tone: 'graphite', bg: 'bg-[#F2F4F7] text-[#475467]', label: 'Expired' },
  converted_to_quotation: { icon: ArrowRightLeft, tone: 'success', bg: 'bg-[#ECFDF3] text-[#16A34A]', label: 'Conversion' },
  converted_to_deal: { icon: ArrowRightLeft, tone: 'success', bg: 'bg-[#ECFDF3] text-[#16A34A]', label: 'Conversion' },
};

interface ProposalActivityTimelineProps {
  events: DemoActivityEvent[];
  simulatedNotice?: boolean;
}

export const ProposalActivityTimeline: React.FC<ProposalActivityTimelineProps> = ({
  events,
  simulatedNotice = true,
}) => {
  if (events.length === 0) {
    return (
      <EmptyState
        icon={<Eye className="h-5 w-5" />}
        title="No activity recorded yet"
        description="Proposal creation, PDF exports, share links, and simulated client interactions will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {simulatedNotice && (
        <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-1.5">
          Demo Activity Timeline — events below are simulated locally and do not represent live client tracking.
        </p>
      )}
      <div className="relative space-y-3 pl-2">
        <div className="absolute left-[18px] top-3 bottom-3 w-px bg-[#E5E5E3] dark:bg-[#343B46]" />
        {events.map((ev) => {
          const meta = EVENT_STYLE[ev.eventType] || EVENT_STYLE.proposal_created;
          const Icon = meta.icon;
          return (
            <div key={ev.id} className="relative flex items-start gap-3">
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border border-white dark:border-[#20252E] ${meta.bg}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-lg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] truncate">
                      {ev.title}
                    </p>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <span className="text-[10px] text-[#667085] dark:text-[#98A2B3] tabular-nums whitespace-nowrap">
                    {new Date(ev.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1 leading-relaxed">
                  {ev.description}
                </p>
                <p className="text-[10px] font-medium text-[#667085] dark:text-[#98A2B3] mt-1">
                  Actor: <span className="text-[#20252E] dark:text-[#F8F8F7]">{ev.actor}</span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
