import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User } from '@prisma/client';
import { db } from '@/lib/db';
import { ApiError } from '@/lib/api';
import type { PublicUser } from '@/lib/types';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifyAdminSessionToken,
  verifySessionToken,
} from './jwt';
import {
  getAdminAllowEmails,
  isCfAccessConfigured,
  verifyCfAccessHeaders,
} from './cf-access';

export async function getRequestMeta() {
  const h = await headers();
  const ip =
    h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '127.0.0.1';
  const host = (h.get('x-forwarded-host') || h.get('host') || '').split(':')[0].toLowerCase();
  const userAgent = h.get('user-agent') || 'Unknown';
  const isNative =
    h.get('x-goltree-client') === 'native' || /GoltreeApp|GoltreeNative/i.test(userAgent);
  return { ip, userAgent, host, isNative };
}

export async function getCookieDomain(): Promise<string | undefined> {
  const h = await headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '').split(':')[0].toLowerCase();
  if (host === 'goltree.com' || host.endsWith('.goltree.com')) {
    return '.goltree.com';
  }
  return undefined;
}

/**
 * Creates a clean persistent USER session shared across goltree.com, dash.goltree.com,
 * and tv.goltree.com via the canonical `.goltree.com` cookie (`apx_session`, 30 days).
 *
 * Enforces 1 active WEB session + 1 active NATIVE_APP session per user so signing in on
 * your phone app never unexpectedly kicks you out of your desktop browser (and stale
 * duplicate logins in the same device class are cleanly revoked).
 */
export async function createSession(user: Pick<User, 'id' | 'role'>) {
  const meta = await getRequestMeta();
  const uaTag = meta.isNative ? '[NATIVE]' : '[WEB]';
  const storedUa = meta.userAgent.startsWith('[') ? meta.userAgent : `${uaTag} ${meta.userAgent}`;

  // Revoke previous active sessions only within the same platform class (WEB vs NATIVE)
  // AND skip any admin-panel sessions (tagged [ADMIN]) so user & admin never interfere.
  const activeSessions = await db.session.findMany({
    where: { userId: user.id, revokedAt: null },
    select: { id: true, userAgent: true },
  });
  const toRevoke = activeSessions
    .filter((s) => {
      const ua = s.userAgent || '';
      if (ua.startsWith('[ADMIN]')) return false;
      const prevNative = ua.startsWith('[NATIVE]') || /GoltreeApp|GoltreeNative/i.test(ua);
      return prevNative === meta.isNative;
    })
    .map((s) => s.id);

  if (toRevoke.length > 0) {
    await db.session.updateMany({
      where: { id: { in: toRevoke } },
      data: { revokedAt: new Date() },
    });
  }

  const session = await db.session.create({
    data: { userId: user.id, ip: meta.ip, userAgent: storedUa },
  });
  const token = await signSessionToken(
    {
      sid: session.id,
      uid: user.id,
      role: 'USER',
      scope: 'USER',
    },
    SESSION_MAX_AGE_SECONDS
  );
  const jar = await cookies();
  const isHttps =
    (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://') ||
    meta.host.endsWith('goltree.com');
  const domain = await getCookieDomain();

  // Always clear any legacy host-only apx_session cookie when setting the canonical .goltree.com cookie
  if (domain) {
    jar.delete(SESSION_COOKIE);
  }
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    ...(domain ? { domain } : {}),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  await db.auditLog.create({
    data: {
      userId: user.id,
      action: 'LOGIN',
      ip: meta.ip,
      details: JSON.stringify({ ua: meta.userAgent, platform: meta.isNative ? 'NATIVE' : 'WEB' }),
    },
  });
  return session;
}

/**
 * Creates a completely isolated ADMIN session strictly for the Admin Console (`gt_admin_session`).
 * Host-only cookie (NEVER shared with user subdomains).
 */
export async function createAdminSession(admin: Pick<User, 'id' | 'role'>) {
  if (admin.role !== 'ADMIN') {
    throw new ApiError(403, 'Staff admin role required.');
  }
  const meta = await getRequestMeta();

  // Revoke previous active admin sessions for this staff account
  await db.session.updateMany({
    where: {
      userId: admin.id,
      revokedAt: null,
      userAgent: { startsWith: '[ADMIN]' },
    },
    data: { revokedAt: new Date() },
  });

  const session = await db.session.create({
    data: {
      userId: admin.id,
      ip: meta.ip,
      userAgent: `[ADMIN] ${meta.userAgent}`,
    },
  });
  const token = await signSessionToken(
    {
      sid: session.id,
      uid: admin.id,
      role: 'ADMIN',
      scope: 'ADMIN',
    },
    ADMIN_SESSION_MAX_AGE_SECONDS
  );
  const jar = await cookies();
  const isHttps =
    (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://') ||
    meta.host.endsWith('goltree.com');

  jar.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });

  await db.auditLog.create({
    data: {
      userId: admin.id,
      action: 'ADMIN_LOGIN',
      ip: meta.ip,
      details: JSON.stringify({ ua: meta.userAgent, host: meta.host }),
    },
  });
  return session;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const claims = await verifySessionToken(token);
    if (claims) {
      await db.session
        .update({ where: { id: claims.sid }, data: { revokedAt: new Date() } })
        .catch(() => undefined);
    }
  }
  const domain = await getCookieDomain();
  jar.delete(SESSION_COOKIE);
  if (domain) {
    jar.set(SESSION_COOKIE, '', { path: '/', domain, maxAge: 0, httpOnly: true, sameSite: 'lax', secure: true });
  }
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  if (token) {
    const claims = await verifyAdminSessionToken(token);
    if (claims) {
      await db.session
        .update({ where: { id: claims.sid }, data: { revokedAt: new Date() } })
        .catch(() => undefined);
    }
  }
  jar.delete(ADMIN_SESSION_COOKIE);
  jar.set(ADMIN_SESSION_COOKIE, '', { path: '/', maxAge: 0 });
}

/** Returns the signed-in USER and session id, or null. Validates the session row is not revoked. */
export async function getSession(): Promise<{ user: User; sessionId: string } | null> {
  const jar = await cookies();
  // Read ALL apx_session cookies in case a legacy host-only cookie lingers alongside .goltree.com
  const allCookies = jar.getAll(SESSION_COOKIE);
  if (!allCookies.length) return null;

  for (const cookieEntry of allCookies) {
    const token = cookieEntry.value;
    if (!token) continue;
    const claims = await verifySessionToken(token);
    if (!claims || claims.scope === 'ADMIN') continue;
    const session = await db.session.findUnique({
      where: { id: claims.sid },
      include: { user: true },
    });
    if (!session || session.revokedAt || session.userId !== claims.uid) continue;
    if (session.user.status !== 'ACTIVE') continue;
    if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
      await db.session
        .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
        .catch(() => undefined);
    }
    return { user: session.user, sessionId: session.id };
  }
  return null;
}

/** Returns the signed-in ADMIN from the isolated `gt_admin_session` cookie. */
export async function getAdminSession(): Promise<{ user: User; sessionId: string } | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  const claims = await verifyAdminSessionToken(token);
  if (!claims) return null;
  const session = await db.session.findUnique({
    where: { id: claims.sid },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.userId !== claims.uid) return null;
  if (session.user.status !== 'ACTIVE' || session.user.role !== 'ADMIN') return null;
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await db.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
      .catch(() => undefined);
  }
  return { user: session.user, sessionId: session.id };
}

export async function getCurrentUser() {
  return (await getSession())?.user ?? null;
}

export async function getCurrentAdmin(): Promise<User | null> {
  if (isCfAccessConfigured()) {
    return resolveCfAccessAdmin();
  }
  return (await getAdminSession())?.user ?? null;
}

export async function requireUserPage(nextPath?: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/api/auth/session-reset${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ''}`);
  return user;
}

async function resolveCfAccessAdmin(): Promise<User | null> {
  const h = await headers();
  const jar = await cookies();
  const identity = await verifyCfAccessHeaders(h, jar.get('CF_Authorization')?.value);
  if (!identity) return null;

  const allowList = getAdminAllowEmails();
  const explicitlyAllowed = allowList.includes(identity.email);

  const matched = await db.user.findUnique({ where: { email: identity.email } });
  if (matched) {
    if (matched.status !== 'ACTIVE') return null;
    if (matched.role === 'ADMIN' || explicitlyAllowed) return matched;
    return null;
  }

  if (explicitlyAllowed) {
    return db.user.findFirst({
      where: { role: 'ADMIN', status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
    });
  }

  return null;
}

export async function requireAdminPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, 'You need to sign in.');
  return user;
}

export async function requireAdmin() {
  if (isCfAccessConfigured()) {
    const admin = await resolveCfAccessAdmin();
    if (!admin) throw new ApiError(403, 'Cloudflare Access authentication required.');
    return admin;
  }
  const admin = (await getAdminSession())?.user ?? null;
  if (!admin) throw new ApiError(401, 'Admin Console sign-in required.');
  if (admin.role !== 'ADMIN') throw new ApiError(403, 'Admin access required.');
  return admin;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
    kycStatus: user.kycStatus as PublicUser['kycStatus'],
    emailVerified: !!user.emailVerifiedAt,
    totpEnabled: user.totpEnabled,
    referralCode: user.referralCode,
    country: user.country,
  };
}
