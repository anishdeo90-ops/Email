import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createUnsubscribeToken, verifyUnsubscribeToken } from '@/lib/unsubscribe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.redirect(new URL('/unsub?error=missing', req.url))

  try {
    const { email, campaign_id, queue_id } = await verifyUnsubscribeToken(token)

    await supabaseAdmin.from('suppressions').upsert(
      { email: email.toLowerCase(), reason: 'unsubscribe' },
      { onConflict: 'email' }
    )

    // Update queue records for this campaign
    await supabaseAdmin
      .from('email_queue')
      .update({ status: 'suppressed' })
      .eq('recipient_email', email.toLowerCase())
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending')

    await supabaseAdmin.from('email_events').insert({
      email_queue_id: queue_id,
      event_type: 'unsub',
      metadata: { email, campaign_id },
    })

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    return NextResponse.redirect(new URL(`/unsub?success=1&email=${encodeURIComponent(email)}`, appUrl))
  } catch {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    return NextResponse.redirect(new URL('/unsub?error=invalid', appUrl))
  }
}

// Generate unsubscribe token (called at queue-fill time)
export async function POST(req: NextRequest) {
  const { email, campaign_id, queue_id } = await req.json()
  if (!email || !campaign_id || !queue_id) {
    return NextResponse.json({ error: 'email, campaign_id, and queue_id are required' }, { status: 400 })
  }
  const token = await createUnsubscribeToken({ email, campaign_id, queue_id })
  return NextResponse.json({ token })
}
