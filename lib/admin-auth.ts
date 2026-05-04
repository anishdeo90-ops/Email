import { SignJWT, jwtVerify } from 'jose'

const COOKIE_NAME = 'auth'

function getSecret(): Uint8Array {
  const password = process.env.ADMIN_PASSWORD
  if (!password && process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_PASSWORD is required in production')
  }
  return new TextEncoder().encode(password ?? 'dev-admin-password')
}

export async function createAdminSessionToken(): Promise<string> {
  return new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('7d')
    .sign(getSecret())
}

export async function verifyAdminSessionToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    return payload.role === 'admin'
  } catch {
    return false
  }
}

export { COOKIE_NAME }
