import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminSessionToken, COOKIE_NAME } from '@/lib/admin-auth'

const PUBLIC_PATHS = ['/login', '/unsub', '/api/auth', '/api/unsub', '/api/track', '/api/send', '/api/reset-counters', '/api/health-check']

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // Allow static files and Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) {
    return NextResponse.next()
  }

  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminPassword) {
    return process.env.NODE_ENV === 'production'
      ? NextResponse.redirect(new URL('/login', req.url))
      : NextResponse.next()
  }

  const authCookie = req.cookies.get(COOKIE_NAME)?.value
  if (!authCookie || !(await verifyAdminSessionToken(authCookie))) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
