export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}
export function setToken(t: string) { localStorage.setItem('token', t); }
export function clearToken() { localStorage.removeItem('token'); }

export function fileUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return API + path;
}
//placeholder

export async function api(
  path: string,
  opts: RequestInit & { json?: any; form?: FormData } = {}
) {
  const headers: Record<string, string> = { ...(opts.headers as any) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let body: any = opts.body;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = opts.form;
  }

  const res = await fetch(`${API}${path}`, { ...opts, headers, body });
  const data = await res.json().catch(() => ({}));

  // #13: Session timeout — redirect to login on 401
  if (res.status === 401 && typeof window !== 'undefined') {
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

  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
