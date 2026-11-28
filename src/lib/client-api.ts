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
