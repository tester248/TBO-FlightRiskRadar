import { cookies } from 'next/headers'
import { verifyToken, type JwtPayload } from '@/lib/jwt'
import { prisma } from '@/lib/prisma'

// ─── Cookie config ──────────────────────────────────────────────────────────

export const AUTH_COOKIE = 'auth_token' as const

const IS_PRODUCTION = process.env.NODE_ENV === 'production'

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: IS_PRODUCTION,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7, // 7 days in seconds
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface AuthenticatedUser {
  id: string
  email: string
  role: 'user' | 'admin'
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Read the auth cookie, verify the JWT, and fetch the user from the database.
 * Returns the authenticated user or `null` if unauthenticated / token invalid.
 *
 * Use this inside **server components** and **API route handlers**.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(AUTH_COOKIE)?.value

    if (!token) return null

    const payload = verifyToken(token)
    if (!payload) return null

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, role: true },
    })

    if (!user) return null

    return {
      id: user.id,
      email: user.email,
      role: user.role,
    }
  } catch {
    return null
  }
}

/**
 * Lightweight JWT-only verification (no DB round-trip).
 * Suitable for middleware where Prisma is unavailable.
 */
export function verifyAuthToken(token: string): JwtPayload | null {
  return verifyToken(token)
}
