import type { LivenessTelemetryInput } from '../../../services/hrmsApi';

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function verifyGeofence(params: {
  employeeLat: number;
  employeeLng: number;
  officeLat: number;
  officeLng: number;
  maxRadiusMeters: number;
}) {
  const distanceMeters = calculateDistanceMeters(
    params.employeeLat,
    params.employeeLng,
    params.officeLat,
    params.officeLng
  );
  return {
    withinGeofence: distanceMeters <= params.maxRadiusMeters,
    distanceMeters,
    maxRadiusMeters: params.maxRadiusMeters,
  };
}

export function formatTimeInTimezone(
  isoString: string | null | undefined,
  timezone = 'Asia/Kolkata'
): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export interface LandmarkPoint {
  x: number;
  y: number;
}

export class ClientAntiSpoofDetector {
  private baselineSmileRatio: number | null = null;
  private baselineYawRatio: number | null = null;
  private calibrationFrames = 0;
  private framesAnalyzed = 0;
  private motionPasses = 0;
  private staticCount = 0;
  private lockedAsSpoof = false;
  private verified = false;
  private lastNoseTip: LandmarkPoint | null = null;

  reset(): void {
    this.baselineSmileRatio = null;
    this.baselineYawRatio = null;
    this.calibrationFrames = 0;
    this.framesAnalyzed = 0;
    this.motionPasses = 0;
    this.staticCount = 0;
    this.lockedAsSpoof = false;
    this.verified = false;
    this.lastNoseTip = null;
  }

  analyzeLandmarks(landmarks68: LandmarkPoint[]) {
    if (!Array.isArray(landmarks68) || landmarks68.length < 68) {
      return {
        live: false,
        reason: 'Align your face inside the camera frame.',
        progress: 0,
        challenge: 'CALIBRATING' as const,
      };
    }

    if (this.lockedAsSpoof) {
      return {
        live: false,
        reason: 'Static image detected — click Refresh Camera to retry.',
        progress: 0,
        challenge: 'SPOOF_LOCKED' as const,
      };
    }

    if (this.verified) {
      return {
        live: true,
        reason: 'Face verified cleanly — submitting...',
        progress: 100,
        challenge: 'PASSED' as const,
      };
    }

    this.framesAnalyzed += 1;
    const leftEyeOuter = landmarks68[36];
    const rightEyeOuter = landmarks68[45];
    const noseTip = landmarks68[30];
    const mouthLeft = landmarks68[48];
    const mouthRight = landmarks68[54];

    const eyeSpan = Math.hypot(
      rightEyeOuter.x - leftEyeOuter.x,
      rightEyeOuter.y - leftEyeOuter.y
    );
    if (eyeSpan < 5) {
      return {
        live: false,
        reason: 'Move slightly closer to the camera.',
        progress: 10,
        challenge: 'CALIBRATING' as const,
      };
    }

    const mouthWidth = Math.hypot(
      mouthRight.x - mouthLeft.x,
      mouthRight.y - mouthLeft.y
    );
    const smileRatio = mouthWidth / eyeSpan;
    const distLeft = Math.hypot(noseTip.x - leftEyeOuter.x, noseTip.y - leftEyeOuter.y);
    const distRight = Math.hypot(noseTip.x - rightEyeOuter.x, noseTip.y - rightEyeOuter.y);
    const yawRatio = distLeft / Math.max(distRight, 1);

    if (this.calibrationFrames < 2) {
      this.calibrationFrames += 1;
      this.baselineSmileRatio =
        this.baselineSmileRatio === null
          ? smileRatio
          : (this.baselineSmileRatio + smileRatio) / 2;
      this.baselineYawRatio =
        this.baselineYawRatio === null
          ? yawRatio
          : (this.baselineYawRatio + yawRatio) / 2;
      this.lastNoseTip = noseTip;

      return {
        live: false,
        reason: `Calibrating camera (${this.calibrationFrames}/2)...`,
        progress: Math.round((this.calibrationFrames / 2) * 35),
        challenge: 'CALIBRATING' as const,
      };
    }

    const smileDelta = Math.abs(smileRatio - (this.baselineSmileRatio ?? smileRatio));
    const yawDelta = Math.abs(yawRatio - (this.baselineYawRatio ?? yawRatio));
    const noseMove = this.lastNoseTip
      ? Math.hypot(noseTip.x - this.lastNoseTip.x, noseTip.y - this.lastNoseTip.y)
      : 0;
    this.lastNoseTip = noseTip;

    if (noseMove < 0.35 && smileDelta < 0.03 && yawDelta < 0.05) {
      this.staticCount += 1;
    } else {
      this.staticCount = Math.max(0, this.staticCount - 2);
    }

    if (this.staticCount > 80) {
      this.lockedAsSpoof = true;
      return {
        live: false,
        reason: 'No micro-movement detected for 80+ frames.',
        progress: 0,
        challenge: 'SPOOF_LOCKED' as const,
      };
    }

    if (smileDelta > 0.06 || yawDelta > 0.12 || noseMove >= 1.1) {
      this.motionPasses += 1;
    }

    if (this.motionPasses >= 2) {
      this.verified = true;
      return {
        live: true,
        reason: 'Movement confirmed — marking attendance.',
        progress: 100,
        challenge: 'PASSED' as const,
      };
    }

    return {
      live: false,
      reason: 'Look at the camera (or turn/smile slightly)...',
      progress: 40 + this.motionPasses * 25,
      challenge: 'SMILE_OR_TURN' as const,
    };
  }

  toTelemetry(clientConfidence?: number): LivenessTelemetryInput {
    return {
      framesAnalyzed: this.framesAnalyzed,
      motionScore: this.verified ? 85 : Math.min(80, this.motionPasses * 30),
      challengeType: 'SMILE_OR_TURN',
      challengeObserved: this.verified,
      clientConfidence,
    };
  }
}
