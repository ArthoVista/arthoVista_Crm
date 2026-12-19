import crypto from 'crypto';

/**
 * Computes a deterministic SHA-256 hex digest of a raw public share token.
 * Future production database schemas must store ONLY this hash, never the raw token.
 */
export function hashPublicShareToken(rawToken: string): string {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new Error('Share token must be a non-empty string.');
  }
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Constant-time token hash verification to prevent timing side-channel attacks.
 */
export function verifyPublicShareTokenHash(
  rawToken: string,
  storedHashHex: string
): boolean {
  if (!rawToken || !storedHashHex || !/^[0-9a-f]{64}$/i.test(storedHashHex)) {
    return false;
  }
  const computedHex = hashPublicShareToken(rawToken);
  const a = Buffer.from(computedHex, 'hex');
  const b = Buffer.from(storedHashHex.toLowerCase(), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|sharetoken|rawtoken|card|cvv|pan|aadhaar|ssn|apikey/i;

/**
 * Redacts sensitive fields recursively before emitting structured logs.
 */
export function sanitizeLogMetadata(
  input: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input || {})) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = sanitizeLogMetadata(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out;
}

const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Accepts a safe caller-supplied x-request-id correlation header or generates a UUID.
 */
export function resolveCorrelationId(
  headerValue?: string | string[]
): string {
  const candidate = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (candidate && SAFE_REQUEST_ID_PATTERN.test(candidate.trim())) {
    return candidate.trim();
  }
  return crypto.randomUUID();
}
