import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AttendanceRecordDTO,
  HrmsPolicySettingsDTO,
  LivenessTelemetryInput,
} from '../../../services/hrmsApi';
import { useFaceApiModels } from '../hooks/useFaceApiModels';
import {
  ClientAntiSpoofDetector,
  formatTimeInTimezone,
  verifyGeofence,
} from '../utils/geoAndFace';

interface AttendanceTerminalModalProps {
  open: boolean;
  mode: 'check-in' | 'check-out';
  policy: HrmsPolicySettingsDTO | null;
  todayRecord: AttendanceRecordDTO | null;
  onClose: () => void;
  onVerified: (payload: {
    latitude: number | null;
    longitude: number | null;
    descriptor: number[] | null;
    livenessTelemetry?: LivenessTelemetryInput;
  }) => Promise<boolean>;
}

export const AttendanceTerminalModal: React.FC<AttendanceTerminalModalProps> = ({
  open,
  mode,
  policy,
  todayRecord,
  onClose,
  onVerified,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<ClientAntiSpoofDetector>(new ClientAntiSpoofDetector());
  const autoSubmittedRef = useRef(false);
  const submittingRef = useRef(false);
  const watchIdRef = useRef<number | null>(null);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const withinRangeRef = useRef<boolean>(false);

  const onVerifiedRef = useRef(onVerified);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onVerifiedRef.current = onVerified;
    onCloseRef.current = onClose;
  }, [onVerified, onClose]);

  const { ensureModelsLoaded, detectSingleFace, loadingModels, modelError } =
    useFaceApiModels();

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [faceInView, setFaceInView] = useState(false);
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [isSpoofAlert, setIsSpoofAlert] = useState(false);
  const [livenessMessage, setLivenessMessage] = useState(
    'Align your face inside the circle frame'
  );
  const [systemFeedback, setSystemFeedback] = useState(
    'Requesting location access & starting camera...'
  );
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [cameraRestartNonce, setCameraRestartNonce] = useState(0);
  const [modalOpenedAtMs, setModalOpenedAtMs] = useState(() => Date.now());

  const [gpsLoading, setGpsLoading] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [address, setAddress] = useState('');
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);
  const [withinRange, setWithinRange] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const enforceGeofence = policy?.enforceGeofence ?? true;
  const radiusMeters = policy?.geofenceRadiusMeters ?? 100;

  useEffect(() => {
    coordsRef.current = coords;
    withinRangeRef.current = enforceGeofence ? withinRange : true;
  }, [coords, withinRange, enforceGeofence]);

  useEffect(() => {
    if (open) setModalOpenedAtMs(Date.now());
  }, [open, mode]);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopCameraTracks();
    setCameraActive(false);
  }, [stopCameraTracks]);

  const stopGpsWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const resolveGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Browser geolocation is not supported.');
      setGpsLoading(false);
      return;
    }

    stopGpsWatch();
    setGpsLoading(true);
    setGpsError(null);
    setSystemFeedback('Fetching live GPS coordinates...');

    const applyPosition = (position: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = position.coords;
      setCoords({ lat: latitude, lng: longitude });
      setAccuracyMeters(Math.round(accuracy || 0));
      setGpsLoading(false);

      const officeLat = policy?.officeLatitude ?? 28.612321;
      const officeLng = policy?.officeLongitude ?? 77.36582;
      const check = verifyGeofence({
        employeeLat: latitude,
        employeeLng: longitude,
        officeLat,
        officeLng,
        maxRadiusMeters: radiusMeters,
      });
      setDistanceMeters(check.distanceMeters);
      setWithinRange(check.withinGeofence);

      if (enforceGeofence && !check.withinGeofence) {
        setGpsError(
          `Outside ${radiusMeters}m office geofence (${check.distanceMeters}m away).`
        );
        setSystemFeedback(
          `Outside ${radiusMeters}m office zone (${check.distanceMeters}m away).`
        );
      } else {
        setGpsError(null);
        setSubmitError(null);
        autoSubmittedRef.current = false;
        setSystemFeedback(
          `Live GPS Verified (${check.distanceMeters}m from office). Look into camera to mark ${
            mode === 'check-in' ? 'Check-In' : 'Check-Out'
          }.`
        );
      }

      setAddress(
        `${policy?.officeName ?? 'ArthoVista HQ'} (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`
      );
    };

    const handleGpsError = (err: GeolocationPositionError) => {
      setGpsLoading(false);
      const msg =
        err.code === 1
          ? 'Location access denied. Please allow location access and click Refresh GPS.'
          : err.message || 'Unable to retrieve GPS coordinates.';
      setGpsError(msg);
      setSystemFeedback('Location permission needed to verify office coordinates.');
    };

    navigator.geolocation.getCurrentPosition(applyPosition, handleGpsError, {
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 0,
    });

    watchIdRef.current = navigator.geolocation.watchPosition(
      applyPosition,
      () => {},
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );
  }, [
    policy?.officeLatitude,
    policy?.officeLongitude,
    policy?.officeName,
    radiusMeters,
    enforceGeofence,
    mode,
    stopGpsWatch,
  ]);

  const submitAttendance = useCallback(
    async (descriptor: number[] | null, telemetry?: LivenessTelemetryInput) => {
      if (submittingRef.current) return;
      if (!coordsRef.current) {
        setSubmitError('Waiting for GPS coordinates. Please allow location access.');
        autoSubmittedRef.current = false;
        return;
      }
      if (enforceGeofence && !withinRangeRef.current) {
        setSubmitError(`You are outside the ${radiusMeters}m office geofence.`);
        autoSubmittedRef.current = false;
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      setSystemFeedback(
        mode === 'check-in' ? 'Recording Check-In...' : 'Recording Check-Out...'
      );

      const ok = await onVerifiedRef.current({
        latitude: coordsRef.current.lat,
        longitude: coordsRef.current.lng,
        descriptor,
        livenessTelemetry: telemetry,
      });

      submittingRef.current = false;
      setSubmitting(false);
      if (ok) {
        stopCamera();
        onCloseRef.current();
      } else {
        autoSubmittedRef.current = false;
        setLivenessVerified(false);
        detectorRef.current.reset();
        setSystemFeedback('Verification failed. Adjust position and retry.');
      }
    },
    [enforceGeofence, mode, radiusMeters, stopCamera]
  );

  const refreshCamera = useCallback(() => {
    stopCameraTracks();
    detectorRef.current.reset();
    autoSubmittedRef.current = false;
    setCameraError(null);
    setCameraActive(false);
    setIsSpoofAlert(false);
    setLivenessVerified(false);
    setProgress(0);
    setSubmitError(null);
    setSystemFeedback('Restarting camera feed...');
    setCameraRestartNonce((n) => n + 1);
  }, [stopCameraTracks]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCameraTracks();
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;
    autoSubmittedRef.current = false;
    detectorRef.current.reset();

    const gpsInitTimer = window.setTimeout(() => {
      if (!cancelled) resolveGps();
    }, 50);

    async function startCameraTerminal() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Webcam access is unavailable in this browser.');
        }

        const [, stream] = await Promise.all([
          ensureModelsLoaded().catch(() => null),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          }),
        ]);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        setCameraError(null);
        setCameraActive(true);
        setProgress(10);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setLivenessMessage('Face detected — Position your face in the circle');

        const loop = async () => {
          if (cancelled || !videoRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          try {
            const detection = await detectSingleFace(video);
            if (cancelled) return;

            if (canvas && video.videoWidth > 0 && video.videoHeight > 0) {
              if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
              }
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                if (detection?.landmarks68) {
                  const pts = detection.landmarks68;
                  ctx.fillStyle = autoSubmittedRef.current ? '#10b981' : '#3b82f6';
                  for (let i = 36; i <= 47; i += 1) {
                    const pt = pts[i];
                    if (pt) {
                      ctx.beginPath();
                      ctx.arc(pt.x, pt.y, 2.2, 0, 2 * Math.PI);
                      ctx.fill();
                    }
                  }
                }
              }
            }

            if (detection) {
              setFaceInView(true);
              const step = detectorRef.current.analyzeLandmarks(detection.landmarks68);
              setLivenessMessage(step.reason);
              setProgress(step.progress);

              if (step.challenge === 'SPOOF_LOCKED') {
                setIsSpoofAlert(true);
                setLivenessVerified(false);
                setSystemFeedback('Security Alert: Static photo or screen detected.');
                return;
              }

              setIsSpoofAlert(false);
              if (step.live) {
                setLivenessVerified(true);
                const telemetry = detectorRef.current.toTelemetry(detection.confidence);
                if (!autoSubmittedRef.current) {
                  autoSubmittedRef.current = true;
                  await submitAttendance(detection.descriptor, telemetry);
                  return;
                }
              }
            } else {
              setFaceInView(false);
              setIsSpoofAlert(false);
              setLivenessMessage('Align your face inside the circle frame');
            }
          } catch {
            // Ignore warm-up frame errors
          }

          if (!cancelled) {
            timerId = window.setTimeout(loop, 75);
          }
        };

        timerId = window.setTimeout(loop, 120);
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof DOMException && err.name === 'NotAllowedError'
              ? 'Camera permission denied. Enable camera access in browser settings.'
              : err instanceof Error
                ? err.message
                : 'Webcam unavailable.';
          setCameraError(msg);
          setSystemFeedback('Camera unavailable — grant webcam permission to verify.');
        }
      }
    }

    void startCameraTerminal();

    return () => {
      cancelled = true;
      window.clearTimeout(gpsInitTimer);
      if (timerId) window.clearTimeout(timerId);
      stopGpsWatch();
      stopCameraTracks();
    };
  }, [
    open,
    cameraRestartNonce,
    detectSingleFace,
    ensureModelsLoaded,
    resolveGps,
    stopCameraTracks,
    stopGpsWatch,
    submitAttendance,
  ]);

  if (!open) return null;

  const halfDayThreshold = policy?.halfDayHoursThreshold ?? 4;
  const elapsedHoursSinceCheckIn =
    mode === 'check-out' && todayRecord?.checkInTime
      ? Math.max(
          0,
          Number(
            ((modalOpenedAtMs - new Date(todayRecord.checkInTime).getTime()) / 3_600_000).toFixed(2)
          )
        )
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-attendance-modal-title"
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-dark-800 dark:bg-dark-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-dark-800">
          <div>
            <h2
              id="crm-attendance-modal-title"
              className="text-lg font-extrabold text-slate-900 dark:text-white"
            >
              {mode === 'check-in'
                ? 'Mark Attendance — Check-In'
                : 'Mark Attendance — Check-Out'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-dark-400">
              Shift Start: {policy?.shiftStartTime ?? '10:00'} ({policy?.timezone ?? 'Asia/Kolkata'})
              · Allow Location &amp; Camera
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close attendance terminal"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-dark-700 dark:text-slate-400 dark:hover:bg-dark-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {(submitError || modelError) && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError || modelError}</span>
              </div>
            )}

            {elapsedHoursSinceCheckIn !== null &&
              elapsedHoursSinceCheckIn < halfDayThreshold && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Early check-out notice: only {elapsedHoursSinceCheckIn}h elapsed since check-in (below {halfDayThreshold}h half-day threshold), so status records as <strong>ABSENT</strong> until full hours or HR correction.
                  </span>
                </div>
              )}

            {gpsError && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{gpsError}</span>
              </div>
            )}

            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 aspect-video dark:border-dark-800">
              <video
                ref={videoRef}
                muted
                playsInline
                className="h-full w-full object-cover -scale-x-100"
              />
              <canvas
                ref={canvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover -scale-x-100"
              />

              {cameraActive && !cameraError && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4">
                  <div
                    className={`relative h-44 w-44 rounded-full border-2 border-dashed transition-colors ${
                      isSpoofAlert
                        ? 'border-rose-400'
                        : livenessVerified
                          ? 'border-emerald-400'
                          : faceInView
                            ? 'border-blue-400'
                            : 'border-white/50'
                    }`}
                  >
                    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white/80">
                      {livenessVerified ? (
                        <ShieldCheck className="h-6 w-6 text-emerald-400" />
                      ) : null}
                    </span>
                  </div>
                  <div className="mt-3 rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-medium text-white">
                    {submitting
                      ? 'Face Verified — Saving...'
                      : livenessMessage}
                  </div>
                </div>
              )}

              {!cameraActive && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-slate-300">
                  <Loader2 className="mb-2 h-7 w-7 animate-spin text-blue-400" />
                  <p className="text-xs font-medium">
                    {loadingModels ? 'Loading Face AI models...' : 'Starting camera feed...'}
                  </p>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-5 text-center text-slate-200">
                  <Camera className="mb-2 h-8 w-8 text-rose-400" />
                  <p className="max-w-xs text-xs text-rose-200">{cameraError}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-dark-800 dark:bg-dark-800/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Terminal Status
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {systemFeedback}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={refreshCamera}
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-dark-700 dark:bg-dark-900 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Refresh Camera
                  </button>
                  <button
                    type="button"
                    disabled={gpsLoading || submitting}
                    onClick={resolveGps}
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-dark-700 dark:bg-dark-900 dark:text-slate-200"
                  >
                    <Navigation className={`h-3 w-3 ${gpsLoading ? 'animate-spin' : ''}`} />
                    {gpsLoading ? 'Locating...' : 'Refresh GPS'}
                  </button>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-dark-700">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-200"
                  style={{ width: `${Math.max(8, progress)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-dark-800 dark:bg-dark-900">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Today&apos;s Log Details
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Check-In</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {todayRecord?.checkInTime
                    ? formatTimeInTimezone(todayRecord.checkInTime, policy?.timezone)
                    : 'Pending Check-In'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Check-Out</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {todayRecord?.checkOutTime
                    ? formatTimeInTimezone(todayRecord.checkOutTime, policy?.timezone)
                    : 'Pending Check-Out'}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-dark-800 dark:bg-dark-900">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Location Geofencing
              </div>

              <div className="flex items-start gap-2 text-xs">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    Resolved Live Coordinates
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {coords
                      ? `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}${
                          accuracyMeters !== null ? ` (±${accuracyMeters}m)` : ''
                        }`
                      : gpsLoading
                        ? 'Acquiring GPS...'
                        : 'Not captured'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs">
                <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    Office Zone
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {address || policy?.officeName || 'ArthoVista HQ'}
                  </div>
                </div>
              </div>

              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  !enforceGeofence || withinRange
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>Office Geofence ({radiusMeters}m)</span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {!enforceGeofence
                      ? 'Optional'
                      : withinRange
                        ? `Within ${radiusMeters}m`
                        : `Outside (${distanceMeters ?? '?'}m)`}
                  </span>
                </div>
                {distanceMeters !== null && (
                  <p className="mt-0.5 text-[11px]">
                    Distance from office: <strong>{distanceMeters}m</strong>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
