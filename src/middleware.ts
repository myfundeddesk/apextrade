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
const USER_AUTH_PAGES = ['/login', '/register', '/forgot-password'];
const MARKETING_PAGES = [
  '/markets',
  '/accounts',
  '/platforms',
  '/how-it-works',
  '/rules',
  '/faq',
  '/download',
  '/contact',
  '/status',
  '/legal',
  '/accessibility',
];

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

function isMultiHost(req: NextRequest): boolean {
  const host = getRequestHost(req);
  return host === 'goltree.com' || host.endsWith('.goltree.com');
}

function clearUserSessionCookies(res: NextResponse, isGoltree: boolean) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isGoltree,
    path: '/',
    maxAge: 0,
  });
  if (isGoltree) {
    res.cookies.set(SESSION_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      domain: '.goltree.com',
      maxAge: 0,
    });
  }
  return res;
}

function userLoginRedirectUrl(req: NextRequest, nextPath: string) {
  if (isMultiHost(req)) {
    const host = getRequestHost(req);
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

async function getValidUserClaims(req: NextRequest) {
  const cookies = req.cookies.getAll(SESSION_COOKIE);
  for (const c of cookies) {
    if (!c.value) continue;
    const claims = await verifySessionToken(c.value);
    if (claims && claims.scope !== 'ADMIN') return claims;
  }
  return null;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostKind = getHostKind(req);
  const multiHost = isMultiHost(req);
  const isExpiredOrReauth =
    req.nextUrl.searchParams.get('expired') === '1' ||
    req.nextUrl.searchParams.get('reauth') === '1';

  // 1. Admin Auth APIs always reachable
  if (pathname === '/api/admin/auth' || pathname.startsWith('/api/admin/auth/')) {
    return NextResponse.next();
  }

  // 2. All other /api/admin/* strictly require isolated Admin session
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

  // 3. Dedicated Admin Subdomain / Container (admin.goltree.com) — single canonical URLs
  if (hostKind === 'admin') {
    const isAdmin = await hasValidAdminAuth(req);

    // Canonicalize /admin -> / and /admin/login -> /login
    if (pathname === '/admin') {
      return NextResponse.redirect(new URL('/' + search, req.url), 308);
    }
    if (pathname === '/admin/login') {
      return NextResponse.redirect(new URL('/login' + search, req.url), 308);
    }

    if (pathname === '/login') {
      if (isAdmin && !isExpiredOrReauth) {
        return NextResponse.redirect(new URL('/', req.url));
      }
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = '/admin/login';
      return NextResponse.rewrite(rewriteUrl);
    }

    if (pathname === '/' || pathname.startsWith('/admin/')) {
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

    // Any non-admin route accidentally visited on admin.goltree.com -> canonical host
    if (pathname.startsWith('/pa') || pathname === '/register' || pathname === '/forgot-password') {
      return NextResponse.redirect(new URL(`https://dash.goltree.com${pathname}${search}`), 308);
    }
    if (pathname.startsWith('/webtrading')) {
      return NextResponse.redirect(new URL(`https://tv.goltree.com/${search}`), 308);
    }
    if (MARKETING_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
      return NextResponse.redirect(new URL(`https://goltree.com${pathname}${search}`), 308);
    }
    return NextResponse.next();
  }

  // 4. Canonical single-URL enforcement across multi-subdomain production hosts
  if (multiHost) {
    // Any /admin/* on non-admin host -> canonical admin.goltree.com
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      const target = pathname === '/admin/login' ? 'https://admin.goltree.com/login' : 'https://admin.goltree.com/';
      return NextResponse.redirect(new URL(target), 308);
    }

    // Landing host (goltree.com): redirect app/terminal/auth routes to their single canonical host!
    if (hostKind === 'landing') {
      if (pathname === '/pa' || pathname.startsWith('/pa/')) {
        return NextResponse.redirect(new URL(`https://dash.goltree.com${pathname}${search}`), 308);
      }
      if (pathname === '/webtrading' || pathname.startsWith('/webtrading/')) {
        return NextResponse.redirect(new URL(`https://tv.goltree.com/${search}`), 308);
      }
      if (USER_AUTH_PAGES.includes(pathname)) {
        return NextResponse.redirect(new URL(`https://dash.goltree.com${pathname}${search}`), 308);
      }
    }

    // Dashboard host (dash.goltree.com): redirect terminal & marketing pages to their canonical hosts!
    if (hostKind === 'dash') {
      if (pathname === '/webtrading' || pathname.startsWith('/webtrading/')) {
        return NextResponse.redirect(new URL(`https://tv.goltree.com/${search}`), 308);
      }
      if (MARKETING_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
        return NextResponse.redirect(new URL(`https://goltree.com${pathname}${search}`), 308);
      }
    }

    // Terminal host (tv.goltree.com): canonical root is /, redirect /webtrading, /pa, /login, marketing!
    if (hostKind === 'tv') {
      if (pathname === '/webtrading' || pathname === '/webtrading/') {
        return NextResponse.redirect(new URL(`https://tv.goltree.com/${search}`), 308);
      }
      if (pathname === '/pa' || pathname.startsWith('/pa/')) {
        return NextResponse.redirect(new URL(`https://dash.goltree.com${pathname}${search}`), 308);
      }
      if (USER_AUTH_PAGES.includes(pathname)) {
        return NextResponse.redirect(new URL(`https://dash.goltree.com${pathname}${search}`), 308);
      }
      if (MARKETING_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
        return NextResponse.redirect(new URL(`https://goltree.com${pathname}${search}`), 308);
      }
    }
  } else {
    // Localhost single-host dev: protect /admin
    if (pathname === '/admin/login') {
      const isAdmin = await hasValidAdminAuth(req);
      if (isAdmin && !isExpiredOrReauth) {
        return NextResponse.redirect(new URL('/admin', req.url));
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
  }

  // 5. On /login, /register, /forgot-password with ?expired=1: ALWAYS clear stale cookie and render login!
  if (USER_AUTH_PAGES.includes(pathname) && isExpiredOrReauth) {
    const res = NextResponse.next();
    return clearUserSessionCookies(res, multiHost);
  }

  // 6. User session verification
  const userClaims = await getValidUserClaims(req);

  // Dedicated Terminal Subdomain / Container (tv.goltree.com/)
  if (hostKind === 'tv' && pathname === '/') {
    if (!userClaims) {
      return NextResponse.redirect(userLoginRedirectUrl(req, '/' + search));
    }
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/webtrading';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Dedicated Client Dashboard Subdomain (dash.goltree.com/)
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

  // Already signed-in user visiting /login or /register (without ?expired=1)
  if (userClaims && (pathname === '/login' || pathname === '/register')) {
    const nextParam = req.nextUrl.searchParams.get('next');
    if (
      nextParam &&
      ((nextParam.startsWith('/') && !nextParam.startsWith('/admin') && !nextParam.startsWith('//')) ||
        nextParam.startsWith('https://tv.goltree.com') ||
        nextParam.startsWith('https://dash.goltree.com'))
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
    '/pa',
    '/pa/:path*',
    '/webtrading',
    '/webtrading/:path*',
    '/admin',
    '/admin/:path*',
    '/api/admin/:path*',
    '/login',
    '/register',
    '/forgot-password',
    '/markets',
    '/accounts',
    '/platforms',
    '/how-it-works',
    '/rules',
    '/faq',
    '/download',
    '/contact',
    '/status',
    '/legal',
    '/accessibility',
  ],
};
