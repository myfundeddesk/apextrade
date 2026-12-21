// JWT helpers that work in both the Edge runtime (middleware) and Node.
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'apx_session';
export const ADMIN_SESSION_COOKIE = 'gt_admin_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export interface SessionClaims {
  sid: string;
  uid: string;
  role: 'USER' | 'ADMIN';
  scope?: 'USER' | 'ADMIN';
}

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET must be set to a random string of at least 32 characters.');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  claims: SessionClaims,
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS
) {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    if (typeof payload.sid !== 'string' || typeof payload.uid !== 'string') return null;
    const role = payload.role === 'ADMIN' ? 'ADMIN' : 'USER';
    const scope = payload.scope === 'ADMIN' ? 'ADMIN' : 'USER';
    return {
      sid: payload.sid,
      uid: payload.uid,
      role,
      scope,
    };
  } catch {
    return null;
  }
}

export async function verifyAdminSessionToken(token: string): Promise<SessionClaims | null> {
  const claims = await verifySessionToken(token);
  if (!claims || claims.role !== 'ADMIN' || claims.scope !== 'ADMIN') return null;
  return claims;
}
