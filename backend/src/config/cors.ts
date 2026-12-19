const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:5174',
  'https://arthovistaservices.sbs',
  'http://arthovistaservices.sbs',
];

function extractHostname(originOrUrl: string): string | null {
  const trimmed = originOrUrl.trim().replace(/\/$/, '');
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAllowedCorsOrigins(env: {
  APP_URL?: string;
  FRONTEND_URL?: string;
  ALLOWED_ORIGINS?: string;
}): string[] {
  const set = new Set<string>(DEFAULT_ALLOWED_ORIGINS);

  if (env.APP_URL) {
    const trimmed = env.APP_URL.trim();
    if (trimmed) set.add(trimmed);
  }

  for (const listVar of [env.FRONTEND_URL, env.ALLOWED_ORIGINS]) {
    if (listVar) {
      for (const item of listVar.split(',')) {
        const trimmed = item.trim();
        if (trimmed) set.add(trimmed);
      }
    }
  }

  return Array.from(set);
}

/**
 * Evaluates CORS origin against explicit allowlist and canonical ArthoVista domain.
 * Non-browser requests (`!origin`) and non-production local environments are permitted;
 * unrecognized origins in production are denied cleanly (`false`).
 */
export function isCorsOriginAllowed(
  origin: string | undefined,
  options: {
    nodeEnv?: string;
    appUrl?: string;
    frontendUrl?: string;
    allowedOriginsEnv?: string;
  } = {}
): boolean {
  if (!origin) return true;
  if ((options.nodeEnv || 'development') !== 'production') return true;

  const incomingHost = extractHostname(origin);
  if (!incomingHost) return false;

  if (
    incomingHost === 'arthovistaservices.sbs' ||
    incomingHost.endsWith('.arthovistaservices.sbs')
  ) {
    return true;
  }

  const configured = buildAllowedCorsOrigins({
    APP_URL: options.appUrl,
    FRONTEND_URL: options.frontendUrl,
    ALLOWED_ORIGINS: options.allowedOriginsEnv,
  });

  return configured.some((entry) => {
    const allowedHost = extractHostname(entry);
    if (!allowedHost) return false;
    return (
      incomingHost === allowedHost ||
      incomingHost.endsWith(`.${allowedHost}`)
    );
  });
}
