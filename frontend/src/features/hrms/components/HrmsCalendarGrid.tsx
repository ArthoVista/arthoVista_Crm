import React from 'react';
import type { AttendanceRecordDTO, HolidayDTO } from '../../../services/hrmsApi';
import { formatTimeInTimezone } from '../utils/geoAndFace';

interface HrmsCalendarGridProps {
  monthKey: string; // YYYY-MM
  attendanceRecords: AttendanceRecordDTO[];
  holidays?: HolidayDTO[];
  todayDateKey?: string;
  timezone?: string;
  canMarkToday?: boolean;
  canCheckOutToday?: boolean;
  markingBusy?: boolean;
  onMarkToday?: () => void;
  onCheckOutToday?: () => void;
}

const WEEK_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_META: Record<
  AttendanceRecordDTO['status'],
  { label: string; dotClass: string }
> = {
  PRESENT: { label: 'Present', dotClass: 'bg-emerald-500' },
  LATE: { label: 'Late', dotClass: 'bg-amber-500' },
  HALF_DAY: { label: 'Half Day', dotClass: 'bg-orange-500' },
  ABSENT: { label: 'Absent', dotClass: 'bg-rose-500' },
  ON_LEAVE: { label: 'On Leave', dotClass: 'bg-indigo-500' },
  HOLIDAY: { label: 'Holiday', dotClass: 'bg-sky-500' },
  WEEKEND: { label: 'Weekend', dotClass: 'bg-slate-400' },
};

export const HrmsCalendarGrid: React.FC<HrmsCalendarGridProps> = ({
  monthKey,
  attendanceRecords,
  holidays = [],
  todayDateKey,
  timezone = 'Asia/Kolkata',
  canMarkToday = false,
  canCheckOutToday = false,
  markingBusy = false,
  onMarkToday,
  onCheckOutToday,
}) => {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const recordMap = new Map(attendanceRecords.map((r) => [r.dateKey, r]));
  const holidayMap = new Map(holidays.map((h) => [h.dateKey, h]));

  const cells: Array<{ day: number | null; dateKey?: string }> = [];
  for (let i = 0; i < firstDayWeekday; i += 1) {
    cells.push({ day: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({ day: d, dateKey: `${monthKey}-${String(d).padStart(2, '0')}` });
  }

  return (
    <div className="rounded-xl border border-[#E5E5E3] bg-white p-2.5 sm:p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
      <div className="mb-2 sm:mb-3 grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-[#667085] dark:text-[#98A2B3]">
        {WEEK_HEADERS.map((h) => (
          <div key={h} className="min-w-0">
            <span className="sm:hidden">{h.slice(0, 1)}</span>
            <span className="hidden sm:inline">{h}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.dateKey) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-[54px] sm:min-h-[78px] rounded-lg sm:rounded-xl bg-slate-50/50 dark:bg-dark-800/20"
              />
            );
          }

          const rec = recordMap.get(cell.dateKey);
          const hol = holidayMap.get(cell.dateKey);
          const meta = rec ? STATUS_META[rec.status] : null;
          const isToday = Boolean(todayDateKey && cell.dateKey === todayDateKey);
          const isFuture = Boolean(todayDateKey && cell.dateKey > todayDateKey);

          return (
            <div
              key={cell.dateKey}
              className={`flex min-w-0 min-h-[54px] sm:min-h-[78px] flex-col justify-between gap-0.5 sm:gap-1 overflow-hidden rounded-lg sm:rounded-xl border p-1 sm:p-2 text-[11px] sm:text-xs transition-colors ${
                hol
                  ? 'border-violet-200 bg-violet-50/70 dark:border-violet-900/50 dark:bg-violet-950/20'
                  : isToday
                    ? 'border-[#EA580C] bg-[#FFF1E8]/60 ring-1 ring-[#EA580C]/25 dark:border-[#FB923C] dark:bg-[#EA580C]/10'
                    : rec
                      ? 'border-[#E5E5E3] bg-white dark:border-[#343B46] dark:bg-[#171B22]'
                      : isFuture
                        ? 'border-[#E5E5E3]/60 bg-[#F8F8F7]/60 opacity-65 dark:border-[#343B46]/50 dark:bg-[#171B22]/40'
                        : 'border-[#E5E5E3]/70 bg-[#F8F8F7] dark:border-[#343B46]/60 dark:bg-[#171B22]/60'
              }`}
              title={
                hol
                  ? `Holiday: ${hol.name}`
                  : rec
                    ? `${meta?.label ?? rec.status}${
                        rec.checkInTime
                          ? ` · In ${formatTimeInTimezone(rec.checkInTime, timezone)}`
                          : ''
                      }`
                    : isToday
                      ? 'Today — check in / check out with current time'
                      : isFuture
                        ? 'Future date — attendance locked'
                        : cell.dateKey
              }
            >
              <div className="flex min-w-0 items-center justify-between gap-0.5 sm:gap-1">
                <div className="flex min-w-0 items-center gap-1">
                  <span
                    className={`font-bold tabular-nums leading-none ${
                      isToday
                        ? 'text-blue-700 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {isToday && (
                    <>
                      <span className="hidden sm:inline rounded bg-[#EA580C] px-1.5 py-px text-[9px] font-semibold text-white">
                        Today
                      </span>
                      <span
                        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#EA580C] sm:hidden"
                        aria-label="Today"
                      />
                    </>
                  )}
                </div>
                {rec && (
                  <span
                    className={`h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0 rounded-full ${meta?.dotClass ?? 'bg-slate-400'}`}
                  />
                )}
              </div>

              {hol ? (
                <span className="block truncate text-[9px] sm:text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                  {hol.name}
                </span>
              ) : rec ? (
                <div className="min-w-0 space-y-1">
                  <div className="truncate text-[9px] sm:text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                    <span className="sm:hidden">{meta?.label?.slice(0, 4)}</span>
                    <span className="hidden sm:inline">
                      {meta?.label}
                      {rec.workHours > 0
                        ? ` · ${rec.workHours}h`
                        : rec.checkInTime
                          ? ` · ${formatTimeInTimezone(rec.checkInTime, timezone)}`
                          : ''}
                    </span>
                  </div>
                  {isToday && canCheckOutToday && onCheckOutToday && (
                    <button
                      type="button"
                      disabled={markingBusy}
                      onClick={onCheckOutToday}
                      className="w-full truncate rounded-lg bg-slate-900 px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {markingBusy ? '...' : (
                        <>
                          <span className="sm:hidden">Out</span>
                          <span className="hidden sm:inline">Check Out</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : isToday && canMarkToday && onMarkToday ? (
                <button
                  type="button"
                  disabled={markingBusy}
                  onClick={onMarkToday}
                  className="btn-blue-45 w-full truncate rounded-lg px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {markingBusy ? '...' : (
                    <>
                      <span className="sm:hidden">In</span>
                      <span className="hidden sm:inline">Check In</span>
                    </>
                  )}
                </button>
              ) : isFuture ? (
                <span className="truncate text-[9px] sm:text-[10px] text-slate-400">
                  <span className="sm:hidden">—</span>
                  <span className="hidden sm:inline">Locked</span>
                </span>
              ) : (
                <span className="text-[9px] sm:text-[10px] text-slate-400">—</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
