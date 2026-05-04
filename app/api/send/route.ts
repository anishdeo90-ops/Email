import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { sendEmail } from '@/lib/smtp'
import { cronAuthOk } from '@/lib/cron-auth'
import { canUseInbox } from '@/lib/limits'
import type { Inbox, EmailQueue } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!cronAuthOk(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const now = new Date().toISOString()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  // Fetch pending emails due now
  const { data: items, error } = await supabaseAdmin
    .from('email_queue')
    .select('*')
    .eq('status', 'pending')
    .lte('scheduled_at', now)
    .lt('attempts', 3)
    .limit(50) // max 50 per cron tick to stay within execution time

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!items?.length) return NextResponse.json({ sent: 0, message: 'No emails due' })

  // Load all needed inboxes in one query
  const inboxIds = Array.from(new Set(items.map((i: EmailQueue) => i.inbox_id)))
  const { data: inboxes } = await supabaseAdmin
    .from('inboxes')
    .select('*')
    .in('id', inboxIds)

  const inboxMap = new Map<string, Inbox>((inboxes ?? []).map((i: Inbox) => [i.id, i]))

  const campaignIds = Array.from(new Set(items.map((i: EmailQueue) => i.campaign_id)))
  const { data: campaigns } = await supabaseAdmin
    .from('campaigns')
    .select('id, status')
    .in('id', campaignIds)

  const campaignStatus = new Map<string, string>(
    (campaigns ?? []).map((c: { id: string; status: string }) => [c.id, c.status])
  )

  let sent = 0
  let failed = 0

  for (const item of items as EmailQueue[]) {
    if (!['scheduled', 'sending'].includes(campaignStatus.get(item.campaign_id) ?? '')) continue

    const inbox = inboxMap.get(item.inbox_id)
    if (!inbox) continue

    // Skip if inbox is inactive, in cooldown, or at daily cap
    if (!canUseInbox(inbox)) {
      continue
    }

    // Min 10-minute gap between sends from same inbox
    if (inbox.last_used_at) {
      const lastSent = new Date(inbox.last_used_at).getTime()
      if (Date.now() - lastSent < 10 * 60 * 1000) continue
    }

    const { data: claimed, error: claimError } = await supabaseAdmin
      .from('email_queue')
      .update({ status: 'sending' })
      .eq('id', item.id)
      .eq('status', 'pending')
      .select()
      .single()

    if (claimError || !claimed) continue

    const claimedItem = claimed as EmailQueue

    const { data: reserved } = await supabaseAdmin.rpc('reserve_inbox_send', {
      inbox_id_arg: inbox.id,
    })

    if (!reserved) {
      await supabaseAdmin
        .from('email_queue')
        .update({ status: 'pending' })
        .eq('id', claimedItem.id)
      continue
    }

    inbox.daily_sent++
    inbox.last_used_at = new Date().toISOString()

    const result = await sendEmail(inbox, claimedItem, appUrl)

    if (result.success) {
      await supabaseAdmin
        .from('email_queue')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          message_id: result.messageId,
          attempts: claimedItem.attempts + 1,
        })
        .eq('id', claimedItem.id)

      await supabaseAdmin.from('email_events').insert({
        email_queue_id: claimedItem.id,
        event_type: 'sent',
        metadata: { inbox: inbox.email, message_id: result.messageId },
      })

      // Update campaign sent_count
      await supabaseAdmin.rpc('increment_campaign_sent', { campaign_id_arg: claimedItem.campaign_id })
      await supabaseAdmin
        .from('campaigns')
        .update({ status: 'sending' })
        .eq('id', claimedItem.campaign_id)
        .eq('status', 'scheduled')
      await supabaseAdmin.rpc('maybe_complete_campaign', { campaign_id_arg: claimedItem.campaign_id })

      sent++
    } else {
      const nextAttempts = claimedItem.attempts + 1
      const isFinal = nextAttempts >= 3

      await supabaseAdmin
        .from('email_queue')
        .update({
          status: isFinal ? 'failed' : 'pending',
          attempts: nextAttempts,
          last_error: result.error,
          // Exponential backoff: reschedule
          scheduled_at: isFinal
            ? item.scheduled_at
            : new Date(Date.now() + Math.min(1000 * Math.pow(2, nextAttempts), 30000)).toISOString(),
        })
        .eq('id', claimedItem.id)

      if (isFinal) {
        await supabaseAdmin.rpc('increment_campaign_failed', { campaign_id_arg: claimedItem.campaign_id })
        await supabaseAdmin.rpc('maybe_complete_campaign', { campaign_id_arg: claimedItem.campaign_id })
        failed++
      }
    }
  }

  return NextResponse.json({ sent, failed, total: items.length })
}
