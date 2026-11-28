import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/jwt';

const PROTECTED = ['/pa', '/webtrading', '/admin'];
const AUTH_PAGES = ['/login', '/register'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (!claims) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    if (pathname.startsWith('/admin') && claims.role !== 'ADMIN') {
      const url = req.nextUrl.clone();
      url.pathname = '/pa/trading/accounts';
      url.search = '';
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
  matcher: ['/pa/:path*', '/webtrading/:path*', '/admin/:path*', '/login', '/register'],
};
