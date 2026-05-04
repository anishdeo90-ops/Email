import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [inboxes, campaignStats, recentEvents] = await Promise.all([
    supabaseAdmin
      .from('inboxes')
      .select('id, email, daily_sent, daily_cap, is_active, in_cooldown, health_score, warmup_phase'),

    supabaseAdmin
      .from('campaigns')
      .select('id, name, status, sent_count, failed_count, total_recipients')
      .order('created_at', { ascending: false })
      .limit(10),

    supabaseAdmin
      .from('email_events')
      .select('event_type')
      .gte('occurred_at', today.toISOString()),
  ])

  const inboxList = inboxes.data ?? []
  const totalSentToday = inboxList.reduce((sum: number, i: { daily_sent: number }) => sum + i.daily_sent, 0)
  const totalCapToday = inboxList.reduce((sum: number, i: { daily_cap: number }) => sum + i.daily_cap, 0)
  const activeInboxes = inboxList.filter((i: { is_active: boolean; in_cooldown: boolean }) => i.is_active && !i.in_cooldown).length

  const events = recentEvents.data ?? []
  const sentToday = events.filter((e: { event_type: string }) => e.event_type === 'sent').length
  const opensToday = events.filter((e: { event_type: string }) => e.event_type === 'open').length

  return NextResponse.json({
    today: {
      sent: totalSentToday,
      cap: totalCapToday,
      opens: opensToday,
      active_inboxes: activeInboxes,
    },
    inboxes: inboxList,
    campaigns: campaignStats.data ?? [],
  })
}
