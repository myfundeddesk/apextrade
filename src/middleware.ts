import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  SESSION_COOKIE,
  verifyAdminSessionToken,
  verifySessionToken,
} from '@/lib/auth/jwt';
import {
  isCfAccessConfigured,
  verifyCfAccessHeaders,
} from '@/lib/auth/cf-access';

const USER_PROTECTED = ['/pa', '/webtrading'];
const USER_AUTH_PAGES = ['/login', '/register'];

function getRequestHost(req: NextRequest): string {
  return (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(':')[0]
    .toLowerCase();
}

function getHostKind(req: NextRequest): 'landing' | 'dash' | 'tv' | 'admin' | 'single' {
  const roleEnv = (process.env.SERVICE_ROLE || '').toLowerCase();
  const host = getRequestHost(req);

  if (host === 'tv.goltree.com' || roleEnv === 'terminal') return 'tv';
  if (host === 'admin.goltree.com' || roleEnv === 'admin') return 'admin';
  if (host === 'dash.goltree.com') return 'dash';
  if (host === 'goltree.com' || host === 'www.goltree.com') return 'landing';
  return 'single';
}

function userLoginRedirectUrl(req: NextRequest, nextPath: string) {
  const host = getRequestHost(req);
  if (host.endsWith('.goltree.com') || host === 'goltree.com') {
    const fullTarget = `https://${host}${nextPath}`;
    return new URL(`https://dash.goltree.com/login?next=${encodeURIComponent(fullTarget)}`);
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(nextPath)}`;
  return url;
}

function adminLoginRedirectUrl(req: NextRequest, hostKind: ReturnType<typeof getHostKind>) {
  const url = req.nextUrl.clone();
  url.pathname = hostKind === 'admin' ? '/login' : '/admin/login';
  url.search = '';
  return url;
}

async function hasValidAdminAuth(req: NextRequest): Promise<boolean> {
  if (isCfAccessConfigured()) {
    const cfClaims = await verifyCfAccessHeaders(
      req.headers,
      req.cookies.get('CF_Authorization')?.value
    );
    return Boolean(cfClaims);
  }
  const adminToken = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!adminToken) return false;
  const adminClaims = await verifyAdminSessionToken(adminToken);
  return Boolean(adminClaims);
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostKind = getHostKind(req);

  // 1. Admin Auth APIs are always reachable so staff can sign in / out / check session
  if (pathname === '/api/admin/auth' || pathname.startsWith('/api/admin/auth/')) {
    return NextResponse.next();
  }

  // 2. All other /api/admin/* endpoints strictly require isolated Admin session (never user apx_session)
  if (pathname.startsWith('/api/admin')) {
    const isAdmin = await hasValidAdminAuth(req);
    if (!isAdmin) {
      return NextResponse.json(
        {
          error: isCfAccessConfigured()
            ? 'Cloudflare Access authentication required.'
            : 'Admin Console authentication required.',
        },
        { status: isCfAccessConfigured() ? 403 : 401 }
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // 3. Dedicated Admin Subdomain / Container (admin.goltree.com) — 100% isolated from user website
  if (hostKind === 'admin') {
    const isAdmin = await hasValidAdminAuth(req);

    // Admin login route on admin.goltree.com (/login or /admin/login)
    if (pathname === '/login' || pathname === '/admin/login') {
      if (isAdmin) {
        const url = req.nextUrl.clone();
        url.pathname = '/';
        url.search = '';
        return NextResponse.redirect(url);
      }
      if (pathname === '/login') {
        const rewriteUrl = req.nextUrl.clone();
        rewriteUrl.pathname = '/admin/login';
        return NextResponse.rewrite(rewriteUrl);
      }
      return NextResponse.next();
    }

    // Root or /admin paths on admin.goltree.com
    if (pathname === '/' || pathname === '/admin' || pathname.startsWith('/admin/')) {
      if (!isAdmin) {
        return NextResponse.redirect(adminLoginRedirectUrl(req, hostKind));
      }
      if (pathname === '/') {
        const rewriteUrl = req.nextUrl.clone();
        rewriteUrl.pathname = '/admin';
        return NextResponse.rewrite(rewriteUrl);
      }
      return NextResponse.next();
    }

    // Any user-portal path accidentally opened on admin.goltree.com goes to admin root
    if (
      pathname.startsWith('/pa') ||
      pathname.startsWith('/webtrading') ||
      pathname === '/register'
    ) {
      const url = req.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  // 4. Non-admin host: /admin/login and /admin/* routes strictly isolated from user apx_session
  if (pathname === '/admin/login') {
    const isAdmin = await hasValidAdminAuth(req);
    if (isAdmin) {
      const url = req.nextUrl.clone();
      url.pathname = '/admin';
      url.search = '';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const isAdmin = await hasValidAdminAuth(req);
    if (!isAdmin) {
      return NextResponse.redirect(adminLoginRedirectUrl(req, hostKind));
    }
    return NextResponse.next();
  }

  // 5. User session verification (strictly USER scope, never ADMIN)
  const userToken = req.cookies.get(SESSION_COOKIE)?.value;
  const rawUserClaims = userToken ? await verifySessionToken(userToken) : null;
  const userClaims =
    rawUserClaims && rawUserClaims.scope !== 'ADMIN' ? rawUserClaims : null;

  // Dedicated Terminal Subdomain / Container (tv.goltree.com)
  if (hostKind === 'tv' && pathname === '/') {
    if (!userClaims) {
      return NextResponse.redirect(userLoginRedirectUrl(req, '/' + search));
    }
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/webtrading';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Dedicated Client Dashboard Subdomain (dash.goltree.com)
  if (hostKind === 'dash' && pathname === '/') {
    const url = req.nextUrl.clone();
    url.pathname = userClaims ? '/pa/trading/accounts' : '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Protected user routes (/pa, /webtrading)
  if (USER_PROTECTED.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (!userClaims) {
      return NextResponse.redirect(userLoginRedirectUrl(req, pathname + search));
    }
  }

  // Already signed in USER visiting /login or /register -> never ask to login again
  if (userClaims && USER_AUTH_PAGES.includes(pathname)) {
    const nextParam = req.nextUrl.searchParams.get('next');
    if (
      nextParam &&
      ((nextParam.startsWith('/') && !nextParam.startsWith('/admin')) ||
        nextParam.startsWith('https://tv.goltree.com') ||
        nextParam.startsWith('https://dash.goltree.com') ||
        nextParam.startsWith('https://goltree.com'))
    ) {
      return NextResponse.redirect(new URL(nextParam, req.url));
    }
    const url = req.nextUrl.clone();
    url.pathname = hostKind === 'tv' ? '/' : '/pa/trading/accounts';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/pa/:path*',
    '/webtrading/:path*',
    '/admin/:path*',
    '/api/admin/:path*',
    '/login',
    '/register',
  ],
};
