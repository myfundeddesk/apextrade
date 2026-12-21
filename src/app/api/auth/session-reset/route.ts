import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth/jwt';

export const dynamic = 'force-dynamic';

/**
 * Clears BOTH host-only and cross-subdomain (.goltree.com) user session cookies
 * and redirects cleanly to the canonical login page with ?expired=1 so users are
 * NEVER trapped in a revoked-session deadlock ("You need to sign in." loop).
 */
export async function GET(req: NextRequest) {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(':')[0]
    .toLowerCase();
  const isGoltree = host === 'goltree.com' || host.endsWith('.goltree.com');
  const nextRaw = req.nextUrl.searchParams.get('next') || '';

  let loginUrl: URL;
  if (isGoltree) {
    loginUrl = new URL('https://dash.goltree.com/login');
    loginUrl.searchParams.set('expired', '1');
    if (
      nextRaw.startsWith('https://dash.goltree.com/') ||
      nextRaw.startsWith('https://tv.goltree.com/') ||
      (nextRaw.startsWith('/') && !nextRaw.startsWith('/admin') && !nextRaw.startsWith('//'))
    ) {
      loginUrl.searchParams.set('next', nextRaw);
    }
  } else {
    loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('expired', '1');
    if (nextRaw.startsWith('/') && !nextRaw.startsWith('/admin') && !nextRaw.startsWith('//')) {
      loginUrl.searchParams.set('next', nextRaw);
    }
  }

  const res = NextResponse.redirect(loginUrl);
  const isHttps = isGoltree || (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://');

  // Clear host-only cookie (legacy duplicates)
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 0,
  });

  // Clear canonical cross-subdomain cookie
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
