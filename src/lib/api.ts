/**
 * API client for Midnight (نص الليل).
 * Auth tokens are persisted exclusively via server-issued HttpOnly cookies for same-device auto-login,
 * with an optional in-memory Bearer copy for the current page session (never localStorage/sessionStorage).
 */

let inMemoryPlayerToken: string | null = null;
let inMemoryAdminToken: string | null = null;

export function setInMemoryPlayerToken(token: string | null): void {
  inMemoryPlayerToken = token;
}

export function setInMemoryAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    authRole?: 'player' | 'admin' | 'none';
  } = {},
): Promise<T> {
  const { method = 'GET', body, authRole = 'player' } = options;
  const headers: Record<string, string> = {
    'X-Requested-With': 'midnight-app',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (authRole === 'player' && inMemoryPlayerToken) {
    headers.Authorization = `Bearer ${inMemoryPlayerToken}`;
  } else if (authRole === 'admin' && inMemoryAdminToken) {
    headers.Authorization = `Bearer ${inMemoryAdminToken}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    const errMsg =
      typeof json.error === 'string' && json.error ? json.error : 'حصل خطأ غير متوقع في الاتصال بالسيرفر.';
    throw new ApiError(errMsg, res.status, json);
  }

  return json as T;
}
