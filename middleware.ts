import { NextRequest, NextResponse } from 'next/server'
import { verifyTokenEdge } from '@/lib/jwt-edge'

// ─── Constants (inlined to avoid importing Prisma via lib/auth) ─────────────

const AUTH_COOKIE = 'auth_token'

// ─── Protected route prefixes ───────────────────────────────────────────────

const PROTECTED_PATHS = [
  '/dashboard',
  '/flight-intelligence',
  '/destination-intelligence',
  '/saved-trips',
  '/emergency',
  '/live-support',
  '/live-intelligence',
]

const LOGIN_PATH = '/login'

// ─── Middleware ──────────────────────────────────────────────────────────────

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Only intercept protected paths
  const isProtected = PROTECTED_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )

  if (!isProtected) {
    return NextResponse.next()
  }

  // ⚠️ DEMO MODE: Skip authentication if no database is available
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.DATABASE_URL) {
    console.log('[Middleware] No database configured - allowing access (demo mode)')
    
    // Attach mock user info for demo
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', 'demo-user')
    requestHeaders.set('x-user-role', 'user')
    requestHeaders.set('x-demo-mode', 'true')

    return NextResponse.next({
      request: { headers: requestHeaders },
    })
  }

  // Read token from cookie
  const token = request.cookies.get(AUTH_COOKIE)?.value

  if (!token) {
    return redirectToLogin(request)
  }

  // Verify JWT (edge-compatible, no DB call)
  const payload = await verifyTokenEdge(token)

  if (!payload) {
    // Token invalid or expired — clear it and redirect
    const response = redirectToLogin(request)
    response.cookies.set(AUTH_COOKIE, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    })
    return response
  }

  // Attach user info as request headers for downstream consumption
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-user-id', payload.userId)
  requestHeaders.set('x-user-role', payload.role)

  return NextResponse.next({
    request: { headers: requestHeaders },
  })
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = new URL(LOGIN_PATH, request.url)

  // Preserve the originally requested path so we can redirect back after login
  loginUrl.searchParams.set('callbackUrl', request.nextUrl.pathname)

  return NextResponse.redirect(loginUrl)
}

// ─── Config ─────────────────────────────────────────────────────────────────

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/flight-intelligence/:path*',
    '/destination-intelligence/:path*',
    '/saved-trips/:path*',
    '/emergency/:path*',
    '/live-support/:path*',
    '/live-intelligence/:path*',
  ],
}
