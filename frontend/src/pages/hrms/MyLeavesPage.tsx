import React, { useCallback, useEffect, useId, useState } from 'react';
import { CalendarPlus, X } from 'lucide-react';
import {
  hrmsApi,
  type LeaveBalanceDTO,
  type LeaveRequestDTO,
  type LeaveType,
} from '../../services/hrmsApi';

const LEAVE_BADGE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const MyLeavesPage: React.FC = () => {
  const [balance, setBalance] = useState<LeaveBalanceDTO | null>(null);
  const [requests, setRequests] = useState<LeaveRequestDTO[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [leaveType, setLeaveType] = useState<LeaveType>('CL');
  const [fromDateKey, setFromDateKey] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [toDateKey, setToDateKey] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const typeId = useId();
  const fromId = useId();
  const toId = useId();
  const halfId = useId();
  const reasonId = useId();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrmsApi.getLeavesWorkspace({ page, pageSize: 10 });
      setBalance(res.balance);
      setRequests(res.requests.items);
      setTotalPages(res.requests.totalPages);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to load leaves.',
      });
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await hrmsApi.applyLeave({
        leaveType,
        fromDateKey,
        toDateKey: isHalfDay ? fromDateKey : toDateKey,
        isHalfDay,
        reason,
      });
      setModalOpen(false);
      setReason('');
      setBanner({ type: 'success', text: 'Leave application submitted.' });
      await loadData();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to apply leave.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    try {
      await hrmsApi.cancelLeave(leaveId);
      setBanner({ type: 'success', text: 'Leave request cancelled.' });
      await loadData();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to cancel leave.',
      });
    }
  };

  const cards = [
    { label: 'Casual Leave (CL)', val: balance?.clRemaining ?? 0, total: balance?.clTotal ?? 0 },
    { label: 'Sick Leave (SL)', val: balance?.slRemaining ?? 0, total: balance?.slTotal ?? 0 },
    { label: 'Earned Leave (EL)', val: balance?.elRemaining ?? 0, total: balance?.elTotal ?? 0 },
    {
      label: 'Comp-Off / LOP',
      val: balance?.compOffRemaining ?? 0,
      extra: `LOP used: ${balance?.lopUsed ?? 0}`,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-dark-800 dark:bg-dark-900">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            My Leaves
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-dark-400">
            View annual quota balances, apply for leave, and track HR approvals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-blue-45 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-extrabold text-white shadow-md"
        >
          <CalendarPlus className="h-4 w-4" />
          Apply for Leave
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-dark-800 dark:bg-dark-900"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {c.label}
            </div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {c.val}
              {'total' in c && c.total !== undefined ? (
                <span className="text-xs font-medium text-slate-500"> / {c.total}</span>
              ) : null}
            </div>
            {'extra' in c && c.extra && (
              <div className="mt-1 text-xs text-slate-500">{c.extra}</div>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-dark-800 dark:bg-dark-900">
        <h2 className="mb-4 text-base font-extrabold text-slate-900 dark:text-white">
          Leave History
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:border-dark-800">
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Dates</th>
                <th className="py-3 pr-4">Days</th>
                <th className="py-3 pr-4">Reason</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-dark-800">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {loading ? 'Loading leave history...' : 'No leave requests yet.'}
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-bold">{r.leaveType}</td>
                    <td className="py-3 pr-4 tabular-nums">
                      {r.fromDate.slice(0, 10)} → {r.toDate.slice(0, 10)}
                    </td>
                    <td className="py-3 pr-4 font-semibold">{r.totalDays}d</td>
                    <td className="py-3 pr-4 max-w-xs truncate text-slate-600 dark:text-slate-300">
                      {r.reason}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          LEAVE_BADGE[r.status] || LEAVE_BADGE.PENDING
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {(r.status === 'PENDING' || r.status === 'APPROVED') && (
                        <button
                          type="button"
                          onClick={() => void handleCancelLeave(r.id)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex justify-end gap-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crm-apply-leave-title"
        >
          <form
            onSubmit={handleApplyLeave}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-dark-800 dark:bg-dark-900"
          >
            <div className="flex items-center justify-between">
              <h3
                id="crm-apply-leave-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                Apply for Leave
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label htmlFor={typeId} className="mb-1 block text-xs font-bold">
                Leave Type
              </label>
              <select
                id={typeId}
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-dark-700 dark:bg-dark-800"
              >
                <option value="CL">Casual Leave (CL)</option>
                <option value="SL">Sick Leave (SL)</option>
                <option value="EL">Earned Leave (EL)</option>
                <option value="COMP_OFF">Comp-Off</option>
                <option value="LOP">Loss of Pay (LOP)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={fromId} className="mb-1 block text-xs font-bold">
                  From Date
                </label>
                <input
                  id={fromId}
                  type="date"
                  required
                  value={fromDateKey}
                  onChange={(e) => setFromDateKey(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-dark-700 dark:bg-dark-800"
                />
              </div>
              <div>
                <label htmlFor={toId} className="mb-1 block text-xs font-bold">
                  To Date
                </label>
                <input
                  id={toId}
                  type="date"
                  required
                  disabled={isHalfDay}
                  value={isHalfDay ? fromDateKey : toDateKey}
                  onChange={(e) => setToDateKey(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs disabled:opacity-50 dark:border-dark-700 dark:bg-dark-800"
                />
              </div>
            </div>

            <label
              htmlFor={halfId}
              className="flex items-center gap-2 text-xs font-semibold"
            >
              <input
                id={halfId}
                type="checkbox"
                checked={isHalfDay}
                onChange={(e) => setIsHalfDay(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Half-day leave (0.5 day)
            </label>

            <div>
              <label htmlFor={reasonId} className="mb-1 block text-xs font-bold">
                Reason
              </label>
              <textarea
                id={reasonId}
                rows={3}
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leave..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-dark-700 dark:bg-dark-800"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-dark-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-blue-45 h-9 rounded-xl px-4 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {saving ? 'Submitting...' : 'Submit Leave'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
