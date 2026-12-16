// Edge- and Node-compatible Cloudflare Zero Trust Access JWT verifier.
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/** Normalizes a CF_ACCESS_TEAM_DOMAIN value (e.g. "goltree" or "https://goltree.cloudflareaccess.com") to an issuer origin. */
export function normalizeTeamDomain(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  let base = trimmed.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) {
    base = base.includes('.') ? `https://${base}` : `https://${base}.cloudflareaccess.com`;
  }
  try {
    const parsed = new URL(base);
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getCfAccessConfig() {
  const issuer = normalizeTeamDomain(process.env.CF_ACCESS_TEAM_DOMAIN);
  const aud = process.env.CF_ACCESS_AUD?.trim() || null;
  return {
    issuer,
    aud,
    configured: Boolean(issuer && aud),
  };
}

export function isCfAccessConfigured(): boolean {
  return getCfAccessConfig().configured;
}

export function getAdminAllowEmails(): string[] {
  const raw = process.env.ADMIN_ALLOW_EMAILS;
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowedByCfAccess(email: string): boolean {
  const allowList = getAdminAllowEmails();
  if (allowList.length === 0) return true;
  return allowList.includes(email.trim().toLowerCase());
}

function getJwks(issuer: string) {
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksCache.set(issuer, jwks);
  }
  return jwks;
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function extractCfAccessToken(headers: Headers, cookieValue?: string | null): string | null {
  const headerToken = headers.get('cf-access-jwt-assertion')?.trim();
  if (headerToken) return headerToken;
  if (cookieValue?.trim()) return cookieValue.trim();
  return readCookieFromHeader(headers.get('cookie'), 'CF_Authorization')?.trim() || null;
}

export interface CfAccessIdentity {
  email: string;
  payload: JWTPayload;
}

export async function verifyCfAccessToken(token: string): Promise<CfAccessIdentity | null> {
  const { issuer, aud, configured } = getCfAccessConfig();
  if (!configured || !issuer || !aud || !token) return null;

  try {
    const jwks = getJwks(issuer);
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience: aud,
      algorithms: ['RS256'],
    });
    const rawEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!rawEmail || !isEmailAllowedByCfAccess(rawEmail)) return null;
    return { email: rawEmail, payload };
  } catch {
    return null;
  }
}

export async function verifyCfAccessHeaders(
  headers: Headers,
  cookieValue?: string | null
): Promise<CfAccessIdentity | null> {
  const token = extractCfAccessToken(headers, cookieValue);
  if (!token) return null;
  return verifyCfAccessToken(token);
}
