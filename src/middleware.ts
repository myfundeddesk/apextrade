import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/jwt';
import { isCfAccessConfigured, verifyCfAccessHeaders } from '@/lib/auth/cf-access';

const PROTECTED = ['/pa', '/webtrading', '/admin'];
const AUTH_PAGES = ['/login', '/register'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isAdminApi = pathname === '/api/admin' || pathname.startsWith('/api/admin/');
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminApi || isAdminPage) {
    if (isCfAccessConfigured()) {
      const cfIdentity = await verifyCfAccessHeaders(
        req.headers,
        req.cookies.get('CF_Authorization')?.value
      );
      if (!cfIdentity) {
        if (isAdminApi) {
          return NextResponse.json(
            { error: 'Cloudflare Access authentication required.' },
            { status: 403 }
          );
        }
        const url = req.nextUrl.clone();
        url.pathname = '/login';
        url.search = `?next=${encodeURIComponent(pathname + search)}`;
        return NextResponse.redirect(url);
      }
      return NextResponse.next();
    }

    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const claims = token ? await verifySessionToken(token) : null;

    if (!claims) {
      if (isAdminApi) {
        return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
      }
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }

    if (claims.role !== 'ADMIN') {
      if (isAdminApi) {
        return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
      }
      const url = req.nextUrl.clone();
      url.pathname = '/pa/trading/accounts';
      url.search = '';
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (!claims) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }

  if (claims && AUTH_PAGES.includes(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = '/pa/trading/accounts';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/pa/:path*',
    '/webtrading/:path*',
    '/admin/:path*',
    '/api/admin/:path*',
    '/login',
    '/register',
  ],
};
