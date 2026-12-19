import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import {
  dismissNotificationOp,
  filterNotifications,
  getUnreadNotificationCount,
  markAllNotificationsReadOp,
  markNotificationReadOp,
} from '../demo/proposalNotificationService';
import {
  loadPhase4State,
  savePhase4State,
  type NotificationCategory,
  type Phase4DemoState,
} from '../demo/proposalPhase4DemoStore';

export const ProposalNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [state, setState] = useState<Phase4DemoState>(() => loadPhase4State());
  const [category, setCategory] = useState<NotificationCategory | 'all'>('all');

  const unreadCount = useMemo(() => getUnreadNotificationCount(state), [state]);
  const list = useMemo(
    () => filterNotifications(state, category),
    [state, category]
  );

  const commit = (next: Phase4DemoState) => {
    savePhase4State(next);
    setState(next);
  };

  return (
    <div className="space-y-4">
      <ProposalDemoModeBanner
        compact
        label="In-app simulated notification center only. No real emails, WhatsApp, or SMS notifications are sent."
      />

      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#EA580C]" />
            <h3 className="text-sm font-bold text-[#20252E]">
              Proposal Notification Center
            </h3>
            {unreadCount > 0 && <Badge tone="orange">{unreadCount} unread</Badge>}
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<CheckCheck className="h-3.5 w-3.5" />}
            onClick={() => commit(markAllNotificationsReadOp(state))}
          >
            Mark All Read
          </Button>
        </div>

        <div className="flex flex-wrap gap-1 bg-[#F8F8F7] border border-[#E5E5E3] p-1 rounded-lg">
          {[
            { id: 'all', label: 'All' },
            { id: 'approval', label: 'Approvals' },
            { id: 'follow_up', label: 'Follow-ups' },
            { id: 'client_activity', label: 'Client Activity' },
            { id: 'expiry', label: 'Expiry' },
            { id: 'conversion', label: 'Conversions' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id as any)}
              className={`px-3 py-1 rounded-md text-xs font-semibold ${
                category === c.id ? 'bg-white text-[#EA580C] shadow-xs' : 'text-[#667085]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="No notifications in this category"
            description="Simulated reminders and client activity notifications will appear here."
          />
        ) : (
          <div className="space-y-2">
            {list.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read
                    ? 'bg-white border-[#E5E5E3]'
                    : 'bg-[#FFF1E8]/40 border-[#FFC299]'
                }`}
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#20252E]">{n.title}</span>
                    {!n.read && <Badge tone="orange">NEW</Badge>}
                    <Badge tone="neutral">{n.category.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-[#475467]">{n.message}</p>
                  <p className="text-[10px] text-[#667085] tabular-nums">
                    {new Date(n.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {n.proposalId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate('/proposal-maker/reports')}
                    >
                      Open
                    </Button>
                  )}
                  {!n.read && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => commit(markNotificationReadOp(state, n.id))}
                    >
                      Read
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => commit(dismissNotificationOp(state, n.id))}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
