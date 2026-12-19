import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/jwt';
import {
  isCfAccessConfigured,
  verifyCfAccessHeaders,
} from '@/lib/auth/cf-access';

const PROTECTED = ['/pa', '/webtrading', '/admin'];
const AUTH_PAGES = ['/login', '/register'];

function getHostKind(req: NextRequest): 'landing' | 'dash' | 'tv' | 'admin' | 'single' {
  const roleEnv = (process.env.SERVICE_ROLE || '').toLowerCase();
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(':')[0]
    .toLowerCase();

  if (host === 'tv.goltree.com' || roleEnv === 'terminal') return 'tv';
  if (host === 'admin.goltree.com' || roleEnv === 'admin') return 'admin';
  if (host === 'dash.goltree.com') return 'dash';
  if (host === 'goltree.com' || host === 'www.goltree.com') return 'landing';
  return 'single';
}

function loginRedirectUrl(req: NextRequest, nextPath: string) {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(':')[0]
    .toLowerCase();
  if (host.endsWith('.goltree.com') || host === 'goltree.com') {
    const fullTarget = `https://${host}${nextPath}`;
    return new URL(`https://dash.goltree.com/login?next=${encodeURIComponent(fullTarget)}`);
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(nextPath)}`;
  return url;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostKind = getHostKind(req);
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  // Skip static/API routing except /api/admin guard
  if (pathname.startsWith('/api/admin')) {
    if (isCfAccessConfigured()) {
      const cfClaims = await verifyCfAccessHeaders(req.headers, req.cookies.get('CF_Authorization')?.value);
      if (!cfClaims) {
        return NextResponse.json(
          { error: 'Cloudflare Access authentication required.' },
          { status: 403 }
        );
      }
      return NextResponse.next();
    }
    if (!claims) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (claims.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Dedicated Terminal Subdomain / Container (tv.goltree.com)
  if (hostKind === 'tv' && pathname === '/') {
    if (!claims) {
      return NextResponse.redirect(loginRedirectUrl(req, '/' + search));
    }
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/webtrading';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Dedicated Admin Subdomain / Container (admin.goltree.com)
  if (hostKind === 'admin' && pathname === '/') {
    if (isCfAccessConfigured()) {
      const cfClaims = await verifyCfAccessHeaders(req.headers, req.cookies.get('CF_Authorization')?.value);
      if (!cfClaims) {
        return NextResponse.redirect(loginRedirectUrl(req, '/'));
      }
    } else if (!claims) {
      return NextResponse.redirect(loginRedirectUrl(req, '/'));
    } else if (claims.role !== 'ADMIN') {
      const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
        .split(':')[0]
        .toLowerCase();
      const target =
        host.endsWith('.goltree.com') || host === 'goltree.com'
          ? 'https://dash.goltree.com/pa/trading/accounts'
          : '/pa/trading/accounts';
      return NextResponse.redirect(new URL(target, req.url));
    }
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/admin';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Dedicated Client Dashboard Subdomain (dash.goltree.com)
  if (hostKind === 'dash' && pathname === '/') {
    const url = req.nextUrl.clone();
    url.pathname = claims ? '/pa/trading/accounts' : '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Standard /admin route protection
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (isCfAccessConfigured()) {
      const cfClaims = await verifyCfAccessHeaders(req.headers, req.cookies.get('CF_Authorization')?.value);
      if (!cfClaims) {
        return NextResponse.redirect(loginRedirectUrl(req, pathname + search));
      }
      return NextResponse.next();
    }
    if (!claims) {
      return NextResponse.redirect(loginRedirectUrl(req, pathname + search));
    }
    if (claims.role !== 'ADMIN') {
      const url = req.nextUrl.clone();
      url.pathname = '/pa/trading/accounts';
      url.search = '';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // Protected user routes (/pa, /webtrading)
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (!claims) {
      return NextResponse.redirect(loginRedirectUrl(req, pathname + search));
    }
  }

  // Already signed in visiting /login or /register
  if (claims && AUTH_PAGES.includes(pathname)) {
    const nextParam = req.nextUrl.searchParams.get('next');
    if (nextParam && (nextParam.startsWith('/') || nextParam.startsWith('https://tv.goltree.com') || nextParam.startsWith('https://admin.goltree.com') || nextParam.startsWith('https://dash.goltree.com'))) {
      return NextResponse.redirect(new URL(nextParam, req.url));
    }
    const url = req.nextUrl.clone();
    url.pathname = '/pa/trading/accounts';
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
