import type { AuthSession } from '../types/portal';

const SESSION_STORAGE_KEY = 'nivara.session';
export const SESSION_EXPIRED_EVENT = 'nivara:session-expired';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly errors: Array<{ path?: string; message: string }>;

  constructor(
    message: string,
    status = 500,
    code = 'API_ERROR',
    errors: Array<{ path?: string; message: string }> = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export interface ApiSuccessResponse<T, M = Record<string, unknown>> {
  success: true;
  message: string;
  data: T;
  meta: M;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  const fallback = import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
  const candidate = configured?.trim();

  // A local development URL must never leak into a production bundle. If
  // VITE_API_URL was copied from frontend/.env.example into Vercel, the
  // browser would otherwise call its own localhost and every authenticated
  // dashboard request would fail with a network error.
  if (import.meta.env.PROD && candidate) {
    try {
      const hostname = new URL(candidate, window.location.origin).hostname;
      if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') {
        return fallback;
      }
    } catch {
      // Invalid build-time configuration: use the same-origin API below.
      return fallback;
    }
  }

  return (candidate || fallback).replace(/\/$/, '');
}

export function getStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    return parsed?.accessToken ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota/privacy-mode errors
  }
}

let refreshPromise: Promise<AuthSession | null> | null = null;

export async function refreshAccessToken(): Promise<AuthSession | null> {
  if (refreshPromise) return refreshPromise;

  const current = getStoredSession();
  if (!current?.refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });

      if (!response.ok) {
        setStoredSession(null);
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
        return null;
      }

      const json = (await response.json()) as ApiSuccessResponse<{ session: AuthSession }>;
      const nextSession = json.data?.session ?? null;
      setStoredSession(nextSession);
      return nextSession;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T, M = Record<string, unknown>>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiSuccessResponse<T, M>> {
  const { method = 'GET', body, signal, auth = true, retryOnUnauthorized = true } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const session = getStoredSession();
    if (session?.accessToken) {
      headers.Authorization = `Bearer ${session.accessToken}`;
    }
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    signal,
  });

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const refreshed = await refreshAccessToken();
    if (refreshed?.accessToken) {
      return apiRequest<T, M>(path, { ...options, retryOnUnauthorized: false });
    }
    setStoredSession(null);
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T, M>
    | {
        success?: false;
        message?: string;
        code?: string;
        errors?: Array<{ path?: string; message: string }>;
      }
    | null;

  if (!response.ok || !payload || payload.success !== true) {
    const errPayload = payload as {
      message?: string;
      code?: string;
      errors?: Array<{ path?: string; message: string }>;
    } | null;
    throw new ApiError(
      errPayload?.message ?? `Request failed with HTTP ${response.status}`,
      response.status,
      errPayload?.code ?? 'REQUEST_FAILED',
      errPayload?.errors ?? [],
    );
  }

  return payload;
}

export async function apiDownloadBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  const session = getStoredSession();
  const headers: Record<string, string> = {};
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }

  let response = await fetch(`${getApiBaseUrl()}${path}`, { headers, signal });
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed?.accessToken) {
      response = await fetch(`${getApiBaseUrl()}${path}`, {
        headers: { Authorization: `Bearer ${refreshed.accessToken}` },
        signal,
      });
    }
  }

  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
    } | null;
    throw new ApiError(
      json?.message ?? 'Failed to download document',
      response.status,
      json?.code ?? 'DOWNLOAD_FAILED',
    );
  }

  return response.blob();
}
