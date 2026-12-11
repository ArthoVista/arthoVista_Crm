import React, { useEffect, useState } from 'react';
import { CalendarDays, MapPin, PartyPopper } from 'lucide-react';
import {
  hrmsApi,
  type CompanyEventDTO,
  type HolidayDTO,
} from '../../services/hrmsApi';

export const HolidaysEventsPage: React.FC = () => {
  const [holidays, setHolidays] = useState<HolidayDTO[]>([]);
  const [events, setEvents] = useState<CompanyEventDTO[]>([]);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    hrmsApi
      .getHolidaysEvents(year)
      .then((res) => {
        if (!active) return;
        setHolidays(res.holidays);
        setEvents(res.events);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Failed to load holidays & events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-dark-800 dark:bg-dark-900">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Holidays &amp; Events
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-dark-400">
            Official company holiday calendar and upcoming ArthoVista team events.
          </p>
        </div>

        <select
          aria-label="Select holiday year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-dark-700 dark:bg-dark-800 dark:text-white"
        >
          {[year - 1, year, year + 1].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 dark:border-dark-800 dark:bg-dark-900">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <CalendarDays className="h-4 w-4 text-blue-600" />
            Company Holidays ({holidays.length})
          </h2>

          {loading ? (
            <p className="py-6 text-xs text-slate-500">Loading holidays...</p>
          ) : holidays.length === 0 ? (
            <p className="py-6 text-xs text-slate-500">
              No holidays configured for {year}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-dark-800">
              {holidays.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {h.name}
                    </div>
                    {h.description && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {h.description}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {h.dateKey}
                    </div>
                    <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {h.isOptional ? 'OPTIONAL' : h.type}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 dark:border-dark-800 dark:bg-dark-900">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <PartyPopper className="h-4 w-4 text-emerald-600" />
            Company Events ({events.length})
          </h2>

          {loading ? (
            <p className="py-6 text-xs text-slate-500">Loading events...</p>
          ) : events.length === 0 ? (
            <p className="py-6 text-xs text-slate-500">No company events scheduled.</p>
          ) : (
            <div className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-slate-200 p-4 dark:border-dark-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {ev.title}
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {ev.eventType}
                    </span>
                  </div>
                  {ev.description && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {ev.description}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
                    <span className="tabular-nums">
                      {ev.startDateKey}
                      {ev.endDateKey !== ev.startDateKey ? ` → ${ev.endDateKey}` : ''}
                      {!ev.isAllDay && ev.startTime ? ` (${ev.startTime})` : ''}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {ev.location}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
