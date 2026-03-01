import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyPassword } from '@/lib/password'
import { signToken } from '@/lib/jwt'
import { AUTH_COOKIE, COOKIE_OPTIONS } from '@/lib/auth'
import { loginSchema } from '@/lib/validations/auth'
import {
  successResponse,
  errorResponse,
  formatZodErrors,
} from '@/lib/api-response'

/** Generic message for failed login — prevents user enumeration. */
const INVALID_CREDENTIALS = 'Invalid email or password'

export async function POST(request: NextRequest) {
  try {
    // ── Parse body ────────────────────────────────────────────────────────
    const body: unknown = await request.json()

    // ── Validate input ────────────────────────────────────────────────────
    const parsed = loginSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(formatZodErrors(parsed.error.issues), 422)
    }

    const { email, password } = parsed.data

    // ── Find user ─────────────────────────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true, role: true },
    })

    if (!user) {
      return errorResponse(INVALID_CREDENTIALS, 401)
    }

    // ── Verify password ───────────────────────────────────────────────────
    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      return errorResponse(INVALID_CREDENTIALS, 401)
    }

    // ── Issue JWT ─────────────────────────────────────────────────────────
    const token = signToken({ userId: user.id, role: user.role })

    const response = successResponse({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    })

    response.cookies.set(AUTH_COOKIE, token, COOKIE_OPTIONS)

    return response
  } catch (error) {
    console.error('[auth/login]', error)
    return errorResponse('Internal server error', 500)
  }
}
