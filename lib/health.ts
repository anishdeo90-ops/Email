import { supabaseAdmin } from './supabase'

export async function recalculateHealthScores(): Promise<void> {
  const { data: inboxes } = await supabaseAdmin.from('inboxes').select('id, warmup_day, warmup_phase')
  if (!inboxes?.length) return

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  for (const inbox of inboxes) {
    // Count sent emails in last 7 days
    const { count: totalSent } = await supabaseAdmin
      .from('email_queue')
      .select('id', { count: 'exact', head: true })
      .eq('inbox_id', inbox.id)
      .eq('status', 'sent')
      .gte('sent_at', sevenDaysAgo)

    // Count bounces
    const { count: bounces } = await supabaseAdmin
      .from('email_queue')
      .select('id', { count: 'exact', head: true })
      .eq('inbox_id', inbox.id)
      .eq('status', 'bounced')
      .gte('sent_at', sevenDaysAgo)

    // Count opens via events
    const { count: opens } = await supabaseAdmin
      .from('email_events')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', 'open')
      .gte('occurred_at', sevenDaysAgo)

    const sent = totalSent ?? 0
    const bounceCount = bounces ?? 0
    const openCount = opens ?? 0

    const bounceRate = sent > 0 ? bounceCount / sent : 0
    const openRate = sent > 0 ? openCount / sent : 0
    const warmupPenalty = inbox.warmup_phase ? inbox.warmup_day * 2 : 0

    let score = 100
    score -= bounceRate * 40
    score -= warmupPenalty
    score += openRate * 20
    score = Math.max(0, Math.min(100, Math.round(score)))

    // Auto-cooldown if health drops below 40 or bounce rate > 5%
    const shouldCooldown = score < 40 || bounceRate > 0.05

    await supabaseAdmin
      .from('inboxes')
      .update({ health_score: score, in_cooldown: shouldCooldown })
      .eq('id', inbox.id)
  }
}

export async function advanceWarmupDays(): Promise<void> {
  // Inboxes in warmup phase that have sent emails today advance by 1 day
  const { data: warmupInboxes } = await supabaseAdmin
    .from('inboxes')
    .select('id, warmup_day, daily_cap')
    .eq('warmup_phase', true)
    .eq('is_active', true)

  if (!warmupInboxes?.length) return

  for (const inbox of warmupInboxes) {
    const nextDay = inbox.warmup_day + 1
    const graduatedCap = 5 + nextDay * 2

    if (graduatedCap >= inbox.daily_cap) {
      // Warmup complete
      await supabaseAdmin
        .from('inboxes')
        .update({ warmup_phase: false, warmup_day: nextDay })
        .eq('id', inbox.id)
    } else {
      await supabaseAdmin
        .from('inboxes')
        .update({ warmup_day: nextDay })
        .eq('id', inbox.id)
    }
  }
}
