import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { signToken } from '@/lib/jwt'
import { AUTH_COOKIE, COOKIE_OPTIONS } from '@/lib/auth'
import { registerSchema } from '@/lib/validations/auth'
import {
  successResponse,
  errorResponse,
  formatZodErrors,
} from '@/lib/api-response'

export async function POST(request: NextRequest) {
  try {
    // ── Parse body ────────────────────────────────────────────────────────
    const body: unknown = await request.json()

    // ── Validate input ────────────────────────────────────────────────────
    const parsed = registerSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(formatZodErrors(parsed.error.issues), 422)
    }

    const { email, password } = parsed.data

    // ── Check for existing user ───────────────────────────────────────────
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    })

    if (existing) {
      // Intentionally vague to prevent user enumeration
      return errorResponse('Unable to create account with that email', 409)
    }

    // ── Create user ───────────────────────────────────────────────────────
    const passwordHash = await hashPassword(password)

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'user',
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
      },
    })

    // ── Issue JWT ─────────────────────────────────────────────────────────
    const token = signToken({ userId: user.id, role: user.role })

    const response = successResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
        },
      },
      201,
    )

    response.cookies.set(AUTH_COOKIE, token, COOKIE_OPTIONS)

    return response
  } catch (error) {
    console.error('[auth/register]', error)
    return errorResponse('Internal server error', 500)
  }
}
