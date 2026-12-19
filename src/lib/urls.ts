// Cross-subdomain URL helper for Goltree's multi-container Railway deployment:
// - goltree.com        -> Public Landing Page & marketing
// - dash.goltree.com   -> Client Personal Area & Auth
// - tv.goltree.com     -> Dedicated Web Trading Terminal container
// - admin.goltree.com  -> Dedicated Admin Console container
// Falls back cleanly to relative paths on *.up.railway.app or localhost.

export function isGoltreeDomain(host?: string | null): boolean {
  if (!host) return false;
  const clean = host.split(':')[0].toLowerCase();
  return clean === 'goltree.com' || clean.endsWith('.goltree.com');
}

function getClientHost(): string {
  if (typeof window === 'undefined') return '';
  return window.location.host || '';
}

export function getAppUrls(host?: string) {
  const h = host ?? getClientHost();
  const multi = isGoltreeDomain(h);

  return {
    isMultiSubdomain: multi,
    landing: multi ? 'https://goltree.com' : '/',
    login: multi ? 'https://dash.goltree.com/login' : '/login',
    register: multi ? 'https://dash.goltree.com/register' : '/register',
    dashboard: multi ? 'https://dash.goltree.com/pa/trading/accounts' : '/pa/trading/accounts',
    deposit: multi ? 'https://dash.goltree.com/pa/payments/deposit' : '/pa/payments/deposit',
    withdrawal: multi ? 'https://dash.goltree.com/pa/payments/withdrawal' : '/pa/payments/withdrawal',
    newAccount: multi ? 'https://dash.goltree.com/pa/new-account' : '/pa/new-account',
    terminal: multi ? 'https://tv.goltree.com' : '/webtrading',
    admin: multi ? 'https://admin.goltree.com' : '/admin',
    terminalWith: (params: { symbol?: string; accountId?: string }) => {
      const qs = new URLSearchParams();
      if (params.symbol) qs.set('symbol', params.symbol);
      if (params.accountId) qs.set('accountId', params.accountId);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return `${multi ? 'https://tv.goltree.com' : '/webtrading'}${suffix}`;
    },
    paPath: (path: string) => {
      const p = path.startsWith('/') ? path : `/${path}`;
      return multi ? `https://dash.goltree.com${p}` : p;
    },
  };
}
