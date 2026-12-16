import React, { useCallback, useEffect, useId, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import {
  hrmsApi,
  type AttendanceRecordDTO,
  type AttendanceWorkspaceResponse,
  type LivenessTelemetryInput,
} from '../../services/hrmsApi';
import { AttendanceTerminalModal } from '../../features/hrms/components/AttendanceTerminalModal';
import { HrmsCalendarGrid } from '../../features/hrms/components/HrmsCalendarGrid';
import { formatTimeInTimezone, verifyGeofence } from '../../features/hrms/utils/geoAndFace';

const STATUS_BADGE: Record<string, string> = {
  PRESENT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  LATE: 'bg-amber-100 text-amber-800 border-amber-200',
  HALF_DAY: 'bg-orange-100 text-orange-800 border-orange-200',
  ABSENT: 'bg-rose-100 text-rose-800 border-rose-200',
  ON_LEAVE: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  HOLIDAY: 'bg-sky-100 text-sky-800 border-sky-200',
  WEEKEND: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const MyAttendancePage: React.FC = () => {
  const { user, organizations, activeOrganizationId } = useAuthStore();
  const activeOrg =
    organizations.find((o) => o.id === activeOrganizationId) || organizations[0];
  const activeRole = activeOrg?.role || 'Sale Executive';
  const isAdminOrHr =
    ['Admin', 'Super Admin', 'Manager', 'HR', 'HR Manager', 'HR Executive'].includes(
      activeRole
    ) ||
    ['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(
      (user?.email || '').toLowerCase()
    );

  const [data, setData] = useState<AttendanceWorkspaceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [monthKey, setMonthKey] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [modalMode, setModalMode] = useState<'check-in' | 'check-out' | null>(null);
  const [correctionTarget, setCorrectionTarget] =
    useState<AttendanceRecordDTO | null>(null);
  const [reqCheckIn, setReqCheckIn] = useState('');
  const [reqCheckOut, setReqCheckOut] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [syncingRoster, setSyncingRoster] = useState(false);
  const [geo, setGeo] = useState<{
    loading: boolean;
    distanceMeters: number | null;
    withinGeofence: boolean;
    error: string | null;
  }>({
    loading: false,
    distanceMeters: null,
    withinGeofence: false,
    error: null,
  });
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const checkInInputId = useId();
  const checkOutInputId = useId();
  const reasonInputId = useId();

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrmsApi.getAttendanceWorkspace({
        monthKey,
        page,
        pageSize: 10,
      });
      setData(res);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text:
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load attendance workspace.',
      });
    } finally {
      setLoading(false);
    }
  }, [monthKey, page]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleVerifiedAttendance = useCallback(
    async (payload: {
      latitude: number | null;
      longitude: number | null;
      descriptor: number[] | null;
      livenessTelemetry?: LivenessTelemetryInput;
    }): Promise<boolean> => {
      try {
        const record =
          modalMode === 'check-in'
            ? await hrmsApi.checkIn(payload)
            : await hrmsApi.checkOut(payload);
        setBanner({
          type: 'success',
          text:
            modalMode === 'check-in'
              ? `Checked in cleanly (${record.status}).`
              : `Checked out (${record.workHours}h logged today).`,
        });
        await loadWorkspace();
        return true;
      } catch (err: any) {
        setBanner({
          type: 'error',
          text:
            err?.response?.data?.message ||
            err?.message ||
            'Attendance verification failed.',
        });
        return false;
      }
    },
    [modalMode, loadWorkspace]
  );

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTarget) return;
    setSavingCorrection(true);
    setBanner(null);
    try {
      await hrmsApi.submitCorrection({
        attendanceId: correctionTarget.id,
        requestedCheckInTime: reqCheckIn || null,
        requestedCheckOutTime: reqCheckOut || null,
        reason: reqReason,
      });
      setCorrectionTarget(null);
      setReqCheckIn('');
      setReqCheckOut('');
      setReqReason('');
      setBanner({
        type: 'success',
        text: 'Attendance correction request submitted to HR.',
      });
      await loadWorkspace();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text:
          err?.response?.data?.message ||
          'Failed to submit correction request.',
      });
    } finally {
      setSavingCorrection(false);
    }
  };

  const handleSyncAllToHrms = async () => {
    setSyncingRoster(true);
    setBanner(null);
    try {
      const res = await hrmsApi.syncAllEmployees();
      setBanner({
        type: 'success',
        text: `Synced ${res.totalUsers} CRM employees to HRMS (${res.createdCount} newly added, ${res.existingCount} linked).`,
      });
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to sync CRM employees.',
      });
    } finally {
      setSyncingRoster(false);
    }
  };

  const policy = data?.policy ?? null;
  const today = data?.today ?? null;
  const biometric = data?.biometricStatus ?? null;
  const holidays = data?.holidays ?? [];
  const calendarRecords = data?.calendarRecords ?? [];
  const todayDateKey = data?.todayDateKey;
  const history = data?.history ?? {
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  };

  const canCheckIn = !today?.checkInTime && biometric?.enrolled;
  const canCheckOut =
    Boolean(today?.checkInTime) && !today?.checkOutTime && biometric?.enrolled;

  const daysAttended = calendarRecords.filter((r) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)
  ).length;
  const lateCheckIns = calendarRecords.filter((r) => r.isLate).length;
  const totalHoursMonth = calendarRecords.reduce(
    (sum, r) => sum + (r.workHours || 0),
    0
  );

  const handleVerifyGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGeo({
        loading: false,
        distanceMeters: null,
        withinGeofence: false,
        error: 'Geolocation not supported in this browser.',
      });
      return;
    }
    setGeo((prev) => ({ ...prev, loading: true, error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const check = verifyGeofence({
          employeeLat: pos.coords.latitude,
          employeeLng: pos.coords.longitude,
          officeLat: policy?.officeLatitude ?? 28.612321,
          officeLng: policy?.officeLongitude ?? 77.36582,
          maxRadiusMeters: policy?.geofenceRadiusMeters ?? 100,
        });
        setGeo({
          loading: false,
          distanceMeters: check.distanceMeters,
          withinGeofence: check.withinGeofence,
          error: null,
        });
      },
      (err) => {
        setGeo({
          loading: false,
          distanceMeters: null,
          withinGeofence: false,
          error:
            err.code === 1
              ? 'Location permission denied. Enable browser location access.'
              : err.message || 'Unable to verify GPS.',
        });
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );
  }, [policy?.officeLatitude, policy?.officeLongitude, policy?.geofenceRadiusMeters]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
        <div>
          <h1 className="text-lg font-bold text-[#20252E] dark:text-[#F8F8F7] tracking-tight">
            My Attendance
          </h1>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-[#98A2B3]">
            {data?.employee?.employeeCode
              ? `${data.employee.employeeCode} · ${data.employee.departmentName ?? 'Sales'} · `
              : ''}
            Shift {policy?.shiftStartTime ?? '10:00'}–{policy?.shiftEndTime ?? '18:15'} (
            {policy?.timezone ?? 'Asia/Kolkata'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrHr && (
            <button
              type="button"
              disabled={syncingRoster}
              onClick={() => void handleSyncAllToHrms()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#E5E5E3] bg-white px-3.5 text-xs font-semibold text-[#20252E] hover:bg-[#F8F8F7] disabled:opacity-50 dark:border-[#343B46] dark:bg-[#171B22] dark:text-[#F8F8F7]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingRoster ? 'animate-spin text-[#EA580C]' : 'text-[#667085]'}`}
              />
              {syncingRoster ? 'Syncing Roster...' : 'Sync CRM Users to HRMS'}
            </button>
          )}

          {policy?.enforceGeofence && (
            <button
              type="button"
              disabled={geo.loading}
              onClick={handleVerifyGps}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#E5E5E3] bg-white px-3.5 text-xs font-semibold text-[#20252E] hover:bg-[#F8F8F7] disabled:opacity-50 dark:border-[#343B46] dark:bg-[#171B22] dark:text-[#F8F8F7]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#EA580C]" />
              {geo.loading ? 'Locating...' : 'Verify GPS'}
            </button>
          )}

          {!today?.checkInTime && (
            <button
              type="button"
              disabled={!canCheckIn || loading}
              onClick={() => setModalMode('check-in')}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50"
            >
              <LogIn className="h-3.5 w-3.5" />
              Camera Check-In
            </button>
          )}

          {today?.checkInTime && !today?.checkOutTime && (
            <button
              type="button"
              disabled={!canCheckOut || loading}
              onClick={() => setModalMode('check-out')}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Camera Check-Out
            </button>
          )}

          {today?.checkOutTime && (
            <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Completed ({today.workHours}h)
            </span>
          )}
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
          }`}
        >
          {banner.text}
        </div>
      )}

      {!loading && biometric && !biometric.enrolled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Admin Face Registration Pending:</strong> Your account is synced to HRMS
              ({data?.employee?.employeeCode ?? 'Active'}). Ask your Admin/HR to scan your face
              once in <strong>Task Tracker → HR → Face Registration</strong> before daily check-in.
            </span>
          </div>
        </div>
      )}

      {policy?.enforceGeofence && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-600 shadow-sm dark:border-dark-800 dark:bg-dark-900 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-blue-600" />
            <span>
              Office Geofence: <strong>{policy.officeName}</strong> (radius{' '}
              {policy.geofenceRadiusMeters}m)
            </span>
          </div>
          {geo.distanceMeters !== null ? (
            <span
              className={`font-bold ${
                geo.withinGeofence ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              Current distance: {geo.distanceMeters}m{' '}
              {geo.withinGeofence ? '(Inside Geofence)' : '(Outside Geofence)'}
            </span>
          ) : geo.error ? (
            <span className="font-semibold text-amber-700 dark:text-amber-400">{geo.error}</span>
          ) : (
            <span className="text-slate-400">
              Location &amp; camera verified on Check-In / Check-Out
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
          <div className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Today&apos;s Status
          </div>
          <div className="mt-2 text-2xl font-bold text-[#20252E] dark:text-[#F8F8F7]">
            {today ? today.status.replace('_', ' ') : 'NOT CHECKED IN'}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#98A2B3]">
            {today?.checkInTime
              ? `In ${formatTimeInTimezone(today.checkInTime, policy?.timezone)}`
              : 'Tap Camera Check-In inside office zone'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
          <div className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Days Attended ({monthKey})
          </div>
          <div className="mt-2 text-2xl font-bold text-[#20252E] dark:text-[#F8F8F7] tabular-nums">
            {daysAttended}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#98A2B3]">{lateCheckIns} late check-in(s)</div>
        </div>

        <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
          <div className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Hours Logged
          </div>
          <div className="mt-2 text-2xl font-bold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
            {totalHoursMonth.toFixed(1)}h
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#98A2B3]">
            Target {policy?.requiredDailyHours ?? 8.25}h/day
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
          <div className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">
            Face Biometrics &amp; Zone
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-base font-bold text-[#20252E] dark:text-[#F8F8F7]">
            {biometric?.enrolled ? (
              <>
                <ShieldCheck className="h-4.5 w-4.5 text-[#16A34A]" />
                Registered ({biometric.descriptorCount})
              </>
            ) : (
              <>
                <Camera className="h-4.5 w-4.5 text-[#D97706]" />
                Pending Scan
              </>
            )}
          </div>
          <div className="mt-1 flex items-center gap-1 text-xs text-[#667085] dark:text-[#98A2B3]">
            <MapPin className="h-3.5 w-3.5 text-[#EA580C]" />
            {policy?.officeName ?? 'ArthoVista HQ'} ({policy?.geofenceRadiusMeters ?? 100}m)
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Monthly Attendance Calendar
          </h2>
          <input
            type="month"
            aria-label="Filter attendance month"
            value={monthKey}
            onChange={(e) => {
              setMonthKey(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-dark-700 dark:bg-dark-800 dark:text-white"
          />
        </div>
        <HrmsCalendarGrid
          monthKey={monthKey}
          attendanceRecords={calendarRecords}
          holidays={holidays}
          todayDateKey={todayDateKey}
          timezone={policy?.timezone}
          canMarkToday={Boolean(canCheckIn && !loading)}
          canCheckOutToday={Boolean(canCheckOut && !loading)}
          markingBusy={Boolean(modalMode)}
          onMarkToday={() => setModalMode('check-in')}
          onCheckOutToday={() => setModalMode('check-out')}
        />
      </div>

      <div className="rounded-xl border border-[#E5E5E3] bg-white p-5 sm:p-6 shadow-clean dark:border-[#343B46] dark:bg-[#20252E]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#EA580C]" />
            Recent Attendance Logs
          </h2>
        </div>

        <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8F8F7] dark:bg-[#171B22] border-b border-[#E5E5E3] text-[11px] font-semibold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3] dark:border-[#343B46]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Check-In</th>
                <th className="py-3 px-4">Check-Out</th>
                <th className="py-3 px-4">Hours</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Correction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-dark-800">
              {history.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {loading
                      ? 'Loading attendance records...'
                      : 'No attendance records found yet.'}
                  </td>
                </tr>
              ) : (
                history.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-dark-800/40">
                    <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white tabular-nums">
                      {row.dateKey}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          STATUS_BADGE[row.status] || STATUS_BADGE.PRESENT
                        }`}
                      >
                        {row.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 pr-4 tabular-nums">
                      {formatTimeInTimezone(row.checkInTime, policy?.timezone)}
                    </td>
                    <td className="py-3 pr-4 tabular-nums">
                      {formatTimeInTimezone(row.checkOutTime, policy?.timezone)}
                    </td>
                    <td className="py-3 pr-4 font-semibold tabular-nums">
                      {row.workHours}h
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            row.geoVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          GPS{' '}
                          {row.checkInDistanceMeters !== null
                            ? `${row.checkInDistanceMeters}m`
                            : 'N/A'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            row.faceMatched
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.faceMatched ? 'Face Match' : 'Manual'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      {row.correctionStatus === 'PENDING' ? (
                        <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
                          Fix Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectionTarget(row);
                            setReqCheckIn(
                              row.checkInTime
                                ? formatTimeInTimezone(row.checkInTime, policy?.timezone)
                                : '10:00'
                            );
                            setReqCheckOut(
                              row.checkOutTime
                                ? formatTimeInTimezone(row.checkOutTime, policy?.timezone)
                                : '18:15'
                            );
                            setReqReason('');
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-dark-700 dark:text-slate-200 dark:hover:bg-dark-800"
                        >
                          Request Fix
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {history.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-dark-800">
            <span className="text-slate-500">
              Page {history.page} of {history.totalPages} ({history.total} records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-dark-700"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= history.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-dark-700"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <AttendanceTerminalModal
        open={modalMode !== null}
        mode={modalMode ?? 'check-in'}
        policy={policy}
        todayRecord={today}
        onClose={() => setModalMode(null)}
        onVerified={handleVerifiedAttendance}
      />

      {correctionTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crm-correction-title"
        >
          <form
            onSubmit={handleCorrectionSubmit}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-dark-800 dark:bg-dark-900"
          >
            <div className="flex items-center justify-between">
              <h3
                id="crm-correction-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                Request Attendance Fix ({correctionTarget.dateKey})
              </h3>
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={checkInInputId}
                  className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Check-In (HH:MM)
                </label>
                <input
                  id={checkInInputId}
                  type="time"
                  value={reqCheckIn}
                  onChange={(e) => setReqCheckIn(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-dark-700 dark:bg-dark-800"
                />
              </div>
              <div>
                <label
                  htmlFor={checkOutInputId}
                  className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Check-Out (HH:MM)
                </label>
                <input
                  id={checkOutInputId}
                  type="time"
                  value={reqCheckOut}
                  onChange={(e) => setReqCheckOut(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-dark-700 dark:bg-dark-800"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={reasonInputId}
                className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300"
              >
                Reason
              </label>
              <textarea
                id={reasonInputId}
                rows={3}
                required
                minLength={5}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="Explain client visit, GPS drift, or missed punch..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-dark-700 dark:bg-dark-800"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-dark-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCorrection}
                className="btn-blue-45 h-9 rounded-xl px-4 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {savingCorrection ? 'Submitting...' : 'Submit Correction'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
