// SEC8 — fail loud rather than silently pointing prod at localhost. The
// `localhost:4000` fallback stays for dev convenience; in production the
// frontend MUST be built with NEXT_PUBLIC_API_URL set, otherwise every
// API call would 404 against the user's own machine. Throwing at module
// init surfaces the misconfig at build/boot time instead of at first fetch.
if (process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error('NEXT_PUBLIC_API_URL must be set in production');
}
export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// Visitor-facing text for a failed request: raw "Failed to fetch" / "HTTP 502" must never reach the UI.
export function friendlyError(err: unknown) {
  if (err instanceof ApiError) {
    return err.status >= 500
      ? 'مشکلی موقتی در سرور رخ داد. چند لحظه بعد دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.'
      : err.message;
  }
  return 'پاسخی از سرور دریافت نشد. اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.';
}

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token') || sessionStorage.getItem('token');
}
// `remember` defaults to true for back-compat with older callers (credential
// self-update, etc.). Login pages pass it explicitly.
export function setToken(t: string, remember: boolean = true) {
  if (remember) {
    localStorage.setItem('token', t);
    sessionStorage.removeItem('token');
  } else {
    sessionStorage.setItem('token', t);
    localStorage.removeItem('token');
  }
}
export function clearToken() {
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
}

// Wired to a `auth:invalidate` socket event from the server (e.g. after admin
// changes a user's email/mobile, or when the user themselves changes their
// own credentials — that change broadcasts to all of their sessions).
//
// The session that initiated a self-change has its new token in the response
// and shouldn't be redirected. It signals "I'm the source" by setting
// `auth_self_change` on sessionStorage right before the credential request;
// we consume that flag here and skip the redirect for exactly one event.
export function handleAuthInvalidate() {
  if (typeof window === 'undefined') return;
  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('auth_self_change') === '1') {
    sessionStorage.removeItem('auth_self_change');
    return;
  }
  clearToken();
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('credentials_changed', '1');
  }
  window.location.href = '/client-login';
}

export function fileUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return API + path;
}
//placeholder

import { begin as apiProgressBegin, end as apiProgressEnd } from './apiProgress';

export async function api(
  path: string,
  opts: RequestInit & { json?: any; form?: FormData; authToken?: string | null } = {}
) {
  const headers: Record<string, string> = { ...(opts.headers as any) };
  const token = opts.authToken === undefined ? getToken() : opts.authToken;
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let body: any = opts.body;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = opts.form;
  }

  apiProgressBegin();
  let res: Response;
  let data: any;
  try {
    res = await fetch(`${API}${path}`, { ...opts, headers, body });
    data = await res.json().catch(() => ({}));
  } finally {
    apiProgressEnd();
  }

  // #13: Session timeout — redirect to login on 401
  if (res.status === 401 && (!token || data.code === 'SESSION_INVALID') && typeof window !== 'undefined') {
    const isAuthPage = window.location.pathname.includes('login') ||
                       window.location.pathname.includes('reset') ||
                       window.location.pathname.includes('forgot');
    if (!isAuthPage) {
      clearToken();
      // Show message and redirect
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('session_expired', '1');
      }
      window.location.href = '/client-login';
      throw new Error('جلسه شما منقضی شده است');
    }
  }

  if (!res.ok) {
    const seconds = Number(data.retryAfterSeconds || res.headers.get('Retry-After'));
    const retryAfterSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
    const wait = res.status === 429 && retryAfterSeconds
      ? ` زمان انتظار: ${new Intl.NumberFormat('fa-IR').format(retryAfterSeconds)} ثانیه.` : '';
    throw new ApiError((data.error || `HTTP ${res.status}`) + wait, res.status, retryAfterSeconds);
  }
  return data;
}
