import crypto from 'node:crypto';
import prisma from '../config/prisma';
import logger from '../utils/logger';

const EXPECTED_SERVICE_KEY = 'CRM';
const SYNC_CACHE_TTL_MS = 10 * 60 * 1000;

const syncedUserCache = new Map<string, number>();

export class HrmsIntegrationError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = 'HrmsIntegrationError';
    this.status = status;
  }
}

function getHrmsBaseUrl(): string {
  const raw = process.env.HRMS_API_BASE_URL?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

function getHrmsSecret(): string {
  const secret = (process.env.HRMS_INTEGRATION_SECRET ?? '').trim();
  if (!secret || secret.length < 16) {
    throw new HrmsIntegrationError(
      'HRMS_INTEGRATION_SECRET is not configured on the CRM server.',
      503
    );
  }
  return secret;
}

export function signHrmsServiceHeaders(params: {
  method: string;
  pathname: string;
  bodyText?: string;
}): Record<string, string> {
  const secret = getHrmsSecret();
  const timestampMs = String(Date.now());
  const bodyHash = crypto
    .createHash('sha256')
    .update(params.bodyText || '', 'utf8')
    .digest('hex');
  const canonical = [
    timestampMs,
    params.method.trim().toUpperCase(),
    params.pathname.trim(),
    bodyHash,
  ].join('\n');

  const signature = crypto
    .createHmac('sha256', secret)
    .update(canonical, 'utf8')
    .digest('hex');

  return {
    'x-hrms-service-key': EXPECTED_SERVICE_KEY,
    'x-hrms-timestamp': timestampMs,
    'x-hrms-signature': signature,
  };
}

export async function callHrmsIntegrationApi<T = unknown>(params: {
  method: 'GET' | 'POST';
  pathname: string;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
}): Promise<T> {
  const baseUrl = getHrmsBaseUrl();
  const qs = new URLSearchParams();
  if (params.query) {
    for (const [k, v] of Object.entries(params.query)) {
      if (v !== undefined && v !== null && String(v) !== '') {
        qs.set(k, String(v));
      }
    }
  }
  const queryStr = qs.toString();
  const fullUrl = `${baseUrl}${params.pathname}${queryStr ? `?${queryStr}` : ''}`;
  const bodyText =
    params.method === 'POST' && params.body !== undefined
      ? JSON.stringify(params.body)
      : '';

  const sigHeaders = signHrmsServiceHeaders({
    method: params.method,
    pathname: params.pathname,
    bodyText,
  });

  let response: Response;
  try {
    response = await fetch(fullUrl, {
      method: params.method,
      headers: {
        ...sigHeaders,
        ...(params.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      body: params.method === 'POST' ? bodyText : undefined,
    });
  } catch (err) {
    logger.warn('Failed to reach Task Tracker HRMS integration API:', err);
    throw new HrmsIntegrationError(
      'HRMS service is temporarily unreachable. Please verify the Task Tracker HRMS server is running.',
      503
    );
  }

  let jsonPayload: { ok?: boolean; data?: T; error?: string } | null = null;
  try {
    jsonPayload = (await response.json()) as { ok?: boolean; data?: T; error?: string };
  } catch {
    throw new HrmsIntegrationError(
      `Invalid response from HRMS service (HTTP ${response.status}).`,
      502
    );
  }

  if (!response.ok || !jsonPayload?.ok) {
    throw new HrmsIntegrationError(
      jsonPayload?.error || `HRMS request failed with HTTP ${response.status}.`,
      response.status >= 400 && response.status < 600 ? response.status : 502
    );
  }

  return jsonPayload.data as T;
}

export function mapCrmRoleToDepartmentName(crmRole?: string): string {
  const lower = (crmRole ?? '').trim().toLowerCase();
  if (lower.includes('finance')) return 'Finance';
  if (lower.includes('operat')) return 'Operation';
  if (lower === 'hr' || lower.startsWith('hr ')) return 'HR';
  return 'Sales';
}

export async function syncSingleCrmUserToHrmsBestEffort(input: {
  email: string;
  name: string;
  crmRole?: string;
  phone?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}): Promise<void> {
  const cleanEmail = (input.email ?? '').trim().toLowerCase();
  if (!cleanEmail || !input.name?.trim()) return;

  try {
    await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/employees/sync',
      body: {
        email: cleanEmail,
        name: input.name.trim(),
        crmRole: input.crmRole || 'Sale Executive',
        departmentName: mapCrmRoleToDepartmentName(input.crmRole),
        phone: input.phone,
        status: input.status ?? 'ACTIVE',
      },
    });
    syncedUserCache.set(cleanEmail, Date.now() + SYNC_CACHE_TTL_MS);
  } catch (err) {
    logger.warn(
      `Non-blocking CRM -> HRMS user sync skipped for ${cleanEmail}: ${(err as Error).message}`
    );
  }
}

export async function resolveAndEnsureCrmUserForHrms(
  userId: string,
  crmRole?: string
): Promise<{ email: string; name: string; crmRole: string; departmentName: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      firstName: true,
      lastName: true,
      status: true,
    },
  });

  if (!user) {
    throw new HrmsIntegrationError('CRM user account not found.', 401);
  }

  const cleanEmail = user.email.trim().toLowerCase();
  const fullName = `${user.firstName} ${user.lastName}`.trim() || cleanEmail;
  const effectiveRole = crmRole || 'Sale Executive';
  const departmentName = mapCrmRoleToDepartmentName(effectiveRole);

  const cachedUntil = syncedUserCache.get(cleanEmail) ?? 0;
  if (Date.now() > cachedUntil) {
    await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/employees/sync',
      body: {
        email: cleanEmail,
        name: fullName,
        crmRole: effectiveRole,
        departmentName,
        status: user.status === 'active' ? 'ACTIVE' : 'INACTIVE',
      },
    });
    syncedUserCache.set(cleanEmail, Date.now() + SYNC_CACHE_TTL_MS);
  }

  return {
    email: cleanEmail,
    name: fullName,
    crmRole: effectiveRole,
    departmentName,
  };
}

export async function syncAllCrmUsersToHrms(): Promise<{
  totalUsers: number;
  createdCount: number;
  existingCount: number;
}> {
  const users = await prisma.user.findMany({
    select: {
      email: true,
      firstName: true,
      lastName: true,
      status: true,
      userOrgRoles: {
        select: {
          role: { select: { name: true } },
        },
        take: 1,
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (users.length === 0) {
    return { totalUsers: 0, createdCount: 0, existingCount: 0 };
  }

  const employees = users.map((u) => {
    const roleName = u.userOrgRoles[0]?.role?.name || 'Sale Executive';
    const fullName = `${u.firstName} ${u.lastName}`.trim() || u.email;
    return {
      email: u.email.trim().toLowerCase(),
      name: fullName,
      crmRole: roleName,
      departmentName: mapCrmRoleToDepartmentName(roleName),
      status: u.status === 'active' ? ('ACTIVE' as const) : ('INACTIVE' as const),
    };
  });

  let createdCount = 0;
  let existingCount = 0;
  for (let i = 0; i < employees.length; i += 100) {
    const chunk = employees.slice(i, i + 100);
    const res = await callHrmsIntegrationApi<{
      createdCount: number;
      existingCount: number;
    }>({
      method: 'POST',
      pathname: '/api/integrations/hrms/employees/sync',
      body: { employees: chunk },
    });
    createdCount += res.createdCount ?? 0;
    existingCount += res.existingCount ?? 0;
    for (const emp of chunk) {
      syncedUserCache.set(emp.email, Date.now() + SYNC_CACHE_TTL_MS);
    }
  }

  return {
    totalUsers: employees.length,
    createdCount,
    existingCount,
  };
}
