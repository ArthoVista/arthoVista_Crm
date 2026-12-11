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
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-dark-800 dark:bg-dark-900">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
          <Megaphone className="h-5 w-5 text-blue-600" />
          Announcements
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-dark-400">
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
              className={`rounded-3xl border bg-white p-6 shadow-sm dark:bg-dark-900 ${
                a.readByMe
                  ? 'border-slate-200 dark:border-dark-800'
                  : 'border-blue-300 ring-1 ring-blue-100 dark:border-blue-800'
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
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100"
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
