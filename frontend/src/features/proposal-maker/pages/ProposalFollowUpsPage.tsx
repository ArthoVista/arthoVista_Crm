import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import {
  bucketFollowUps,
  completeFollowUpOp,
  createFollowUpOp,
  rescheduleFollowUpOp,
} from '../demo/proposalFollowUpService';
import {
  getTodayYmd,
  loadPhase4State,
  savePhase4State,
  type FollowUpPriority,
  type Phase4DemoState,
  type ProposalFollowUp,
} from '../demo/proposalPhase4DemoStore';

export const ProposalFollowUpsPage: React.FC = () => {
  const [state, setState] = useState<Phase4DemoState>(() => loadPhase4State());
  const [tab, setTab] = useState<'today' | 'overdue' | 'upcoming' | 'completed' | 'calendar'>(
    'today'
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<ProposalFollowUp | null>(null);
  const [newDate, setNewDate] = useState(getTodayYmd(2));
  const [newNote, setNewNote] = useState('');
  const [proposalId, setProposalId] = useState(state.proposals[0]?.id || '');
  const [priority, setPriority] = useState<FollowUpPriority>('high');
  const [assignedTo, setAssignedTo] = useState('Riya Sharma');
  const [notice, setNotice] = useState<string | null>(null);

  const buckets = useMemo(() => bucketFollowUps(state.followUps), [state.followUps]);

  const commit = (next: Phase4DemoState, msg: string) => {
    savePhase4State(next);
    setState(next);
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const next = createFollowUpOp(state, {
        proposalId,
        dueDate: newDate,
        assignedTo,
        priority,
        notes: newNote,
      });
      commit(next, 'Follow-up scheduled in Phase 4 demo store.');
      setCreateOpen(false);
      setNewNote('');
    } catch (err: any) {
      setNotice(err?.message || 'Unable to schedule follow-up.');
    }
  };

  const handleReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const next = rescheduleFollowUpOp(state, rescheduleTarget.id, newDate, newNote);
    commit(next, `Rescheduled follow-up for ${rescheduleTarget.proposalNumber}.`);
    setRescheduleTarget(null);
    setNewNote('');
  };

  const activeList =
    tab === 'overdue'
      ? buckets.overdue
      : tab === 'upcoming'
        ? buckets.upcoming
        : tab === 'completed'
          ? buckets.completed
          : buckets.today;

  // Group all pending follow-ups by date for calendar view
  const calendarGroups = useMemo(() => {
    const map = new Map<string, ProposalFollowUp[]>();
    for (const f of state.followUps) {
      const arr = map.get(f.dueDate) || [];
      arr.push(f);
      map.set(f.dueDate, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [state.followUps]);

  return (
    <div className="space-y-4">
      <ProposalDemoModeBanner
        compact
        label="Simulated follow-up scheduler & in-app reminders only. No emails, SMS, or WhatsApp alerts are sent."
      />

      {notice && (
        <div className="px-4 py-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
          {notice}
        </div>
      )}

      {/* Reminder KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Today's Follow-ups", count: buckets.today.length, icon: Clock, tone: 'text-[#EA580C]' },
          { label: 'Overdue', count: buckets.overdue.length, icon: AlertTriangle, tone: 'text-[#DC2626]' },
          { label: 'Upcoming', count: buckets.upcoming.length, icon: Calendar, tone: 'text-[#2563EB]' },
          { label: 'Completed', count: buckets.completed.length, icon: CheckCircle2, tone: 'text-[#16A34A]' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} padding="md" className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#667085]">{k.label}</p>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${k.tone}`}>{k.count}</p>
              </div>
              <Icon className={`h-5 w-5 ${k.tone}`} />
            </Card>
          );
        })}
      </div>

      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 bg-[#F8F8F7] border border-[#E5E5E3] p-1 rounded-lg">
            {[
              { id: 'today', label: `Today (${buckets.today.length})` },
              { id: 'overdue', label: `Overdue (${buckets.overdue.length})` },
              { id: 'upcoming', label: `Upcoming (${buckets.upcoming.length})` },
              { id: 'completed', label: `Completed (${buckets.completed.length})` },
              { id: 'calendar', label: 'Calendar View' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  tab === t.id ? 'bg-white text-[#EA580C] shadow-xs' : 'text-[#667085]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setNewDate(getTodayYmd(1));
              setNewNote('');
              setCreateOpen(true);
            }}
          >
            Schedule Follow-up
          </Button>
        </div>

        {tab === 'calendar' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {calendarGroups.map(([date, list]) => (
              <div
                key={date}
                className="p-3 rounded-xl border border-[#E5E5E3] bg-[#F8F8F7]/60 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#20252E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#EA580C]" />
                    {date}
                  </span>
                  <Badge tone="neutral">{list.length}</Badge>
                </div>
                {list.map((f) => (
                  <div
                    key={f.id}
                    className="p-2 rounded-lg bg-white border border-[#E5E5E3] text-[11px] space-y-0.5"
                  >
                    <p className="font-semibold text-[#EA580C]">{f.proposalNumber}</p>
                    <p className="text-[#20252E] font-medium">{f.clientName}</p>
                    <p className="text-[#667085]">{f.notes}</p>
                    <Badge tone={f.completed ? 'success' : f.priority === 'urgent' ? 'danger' : 'warning'}>
                      {f.completed ? 'DONE' : f.priority.toUpperCase()}
                    </Badge>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : activeList.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title="No follow-ups in this view"
            description="Schedule a new follow-up reminder using the button above."
          />
        ) : (
          <div className="space-y-2.5">
            {activeList.map((f) => (
              <div
                key={f.id}
                className="p-3.5 rounded-xl border border-[#E5E5E3] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#EA580C]">
                      {f.proposalNumber}
                    </span>
                    <span className="font-bold text-[#20252E]">{f.clientName}</span>
                    <Badge
                      tone={
                        f.completed
                          ? 'success'
                          : f.priority === 'urgent'
                            ? 'danger'
                            : f.priority === 'high'
                              ? 'orange'
                              : 'neutral'
                      }
                    >
                      {f.completed ? 'COMPLETED' : f.priority.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-[#475467]">{f.notes}</p>
                  <p className="text-[11px] text-[#667085]">
                    Due: <strong>{f.dueDate}</strong> • Assigned: <strong>{f.assignedTo}</strong>
                  </p>
                </div>
                {!f.completed && (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setRescheduleTarget(f);
                        setNewDate(getTodayYmd(2));
                        setNewNote('');
                      }}
                    >
                      Reschedule
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => commit(completeFollowUpOp(state, f.id), `Completed follow-up for ${f.proposalNumber}.`)}
                    >
                      Complete
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Follow-up (Demo)"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <Field label="Proposal">
            <select
              value={proposalId}
              onChange={(e) => setProposalId(e.target.value)}
              className={inputBaseClass}
            >
              {state.proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.proposalNumber} — {p.companyName}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Due Date">
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field label="Priority">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as FollowUpPriority)}
                className={inputBaseClass}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
          </div>
          <Field label="Assigned To">
            <input
              type="text"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Notes">
            <textarea
              rows={3}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Call agenda or reminder note..."
              className={textareaBaseClass}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save Follow-up
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule · ${rescheduleTarget?.proposalNumber || ''}`}
        maxWidth="sm"
      >
        <form onSubmit={handleReschedule} className="space-y-3">
          <Field label="New Due Date">
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Reason (Optional)">
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="e.g., Client traveling"
              className={inputBaseClass}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" type="button" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Update Date
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
