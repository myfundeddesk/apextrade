// Money helpers. All balances are stored as integer cents (USD).

export const toCents = (amount: number) => Math.round(amount * 100);
export const fromCents = (cents: number) => cents / 100;

export function formatMoney(cents: number, currency = 'USD', opts?: { sign?: boolean }) {
  const value = cents / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency === 'USC' ? 'USD' : currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  const body = currency === 'USC' ? `${formatted.replace('$', '')} USC` : formatted;
  if (opts?.sign) return `${value > 0 ? '+' : value < 0 ? '−' : ''}${body}`;
  return value < 0 ? `−${body}` : body;
}

/** Format an amount for an account, converting to US cents for cent accounts. */
export function formatAccountMoney(cents: number, accountType: string, opts?: { sign?: boolean }) {
  if (accountType === 'STANDARD_CENT') return formatMoney(cents * 100, 'USC', opts);
  return formatMoney(cents, 'USD', opts);
}

export function formatPrice(price: number | null | undefined, digits: number) {
  if (price === null || price === undefined || Number.isNaN(price)) return '—';
  return price.toFixed(digits);
}

export function formatNumber(n: number, digits = 2) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function formatPercent(n: number, digits = 2) {
  return `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`;
}

export function formatDateTime(d: Date | string) {
  const date = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(d: Date | string) {
  const date = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    date
  );
}
