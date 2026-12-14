import React, { useCallback, useEffect, useState } from 'react';
import { Check, Megaphone, Pin } from 'lucide-react';
import { hrmsApi, type HrAnnouncementDTO } from '../../services/hrmsApi';

const PRIORITY_STYLE: Record<string, string> = {
  URGENT: 'bg-rose-100 text-rose-800 border-rose-200',
  HIGH: 'bg-amber-100 text-amber-800 border-amber-200',
  NORMAL: 'bg-blue-100 text-blue-800 border-blue-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const AnnouncementsPage: React.FC = () => {
  const [items, setItems] = useState<HrAnnouncementDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await hrmsApi.getAnnouncements();
      setItems(list);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const handleMarkRead = async (id: string) => {
    try {
      await hrmsApi.markAnnouncementRead(id);
      setItems((prev) =>
        prev.map((a) => (a.id === id ? { ...a, readByMe: true } : a))
      );
    } catch {
      // Ignore transient mark-read failure
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
        <h1 className="flex items-center gap-2.5 text-lg font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
          <span className="w-8 h-8 rounded-[8px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
            <Megaphone className="h-4 w-4" />
          </span>
          Announcements
        </h1>
        <p className="mt-1 text-xs text-[#667085] dark:text-[#98A2B3]">
          HR notices, policy updates, and company-wide broadcasts.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-dark-800 dark:bg-dark-900">
          Loading announcements...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-dark-800 dark:bg-dark-900">
          No active announcements right now.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border bg-white p-5 shadow-clean dark:bg-[#20252E] ${
                a.readByMe
                  ? 'border-[#E5E5E3] dark:border-[#343B46]'
                  : 'border-[#EA580C]/60 ring-1 ring-[#EA580C]/15 dark:border-[#EA580C]/50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        PRIORITY_STYLE[a.priority] || PRIORITY_STYLE.NORMAL
                      }`}
                    >
                      {a.priority}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {a.createdAt.slice(0, 10)} · By {a.publishedByName}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {a.title}
                  </h2>
                </div>

                {!a.readByMe ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(a.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#FFC299]/70 bg-[#FFF1E8] px-3 text-xs font-semibold text-[#EA580C] hover:bg-[#FFE0CC] dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/30"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Read
                  </button>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:bg-dark-800 dark:text-slate-300">
                    Read
                  </span>
                )}
              </div>

              <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {a.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
