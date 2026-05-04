import { SignJWT, jwtVerify, type JWTPayload } from 'jose'

interface UnsubscribePayload extends JWTPayload {
  email: string
  campaign_id: string
  queue_id: string
}

function getSecret(): Uint8Array {
  const secret = process.env.UNSUBSCRIBE_SECRET ?? process.env.CRON_SECRET
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('UNSUBSCRIBE_SECRET or CRON_SECRET is required in production')
  }
  return new TextEncoder().encode(secret ?? 'dev-secret-change-me')
}

export async function createUnsubscribeToken(payload: UnsubscribePayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('365d')
    .sign(getSecret())
}

export async function verifyUnsubscribeToken(token: string): Promise<UnsubscribePayload> {
  const { payload } = await jwtVerify(token, getSecret())
  const email = payload.email
  const campaignId = payload.campaign_id
  const queueId = payload.queue_id

  if (typeof email !== 'string' || typeof campaignId !== 'string' || typeof queueId !== 'string') {
    throw new Error('Invalid unsubscribe token payload')
  }

  return { email, campaign_id: campaignId, queue_id: queueId }
}
