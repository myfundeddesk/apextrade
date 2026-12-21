let redirectingToLogin = false;

export async function apiFetch<T = unknown>(
  url: string,
  opts?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...opts,
    headers: {
      ...(opts?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(opts?.headers || {}),
    },
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Auto-recover from expired / revoked user sessions so users never get stuck on "You need to sign in."
    if (
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !url.startsWith('/api/auth/') &&
      !url.startsWith('/api/admin/') &&
      !redirectingToLogin
    ) {
      const p = window.location.pathname;
      const host = window.location.hostname.toLowerCase();
      const inProtectedSurface =
        p.startsWith('/pa') || p.startsWith('/webtrading') || host === 'tv.goltree.com';
      if (inProtectedSurface) {
        const lastReset = Number(sessionStorage.getItem('gt_last_reset') || '0');
        if (Date.now() - lastReset > 4000) {
          redirectingToLogin = true;
          try {
            sessionStorage.setItem('gt_last_reset', String(Date.now()));
          } catch {}
          const next = encodeURIComponent(window.location.href);
          window.location.replace(`/api/auth/session-reset?next=${next}`);
        }
      }
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatUsdCents(cents: number, opts?: { hide?: boolean; sign?: boolean }) {
  if (opts?.hide) return '••••••';
  const val = cents / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(val));
  if (opts?.sign) return `${val > 0 ? '+' : val < 0 ? '-' : ''}${formatted}`;
  return val < 0 ? `-${formatted}` : formatted;
}
