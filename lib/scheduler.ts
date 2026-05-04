import { supabaseAdmin } from './supabase'
import { mutateSubject, mutateHtmlBody, mutatePlainBody } from './mutation'
import { effectiveDailyCap } from './limits'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import type { Inbox, Campaign } from './types'

interface Recipient {
  email: string
  name?: string
}

// Distribute N timestamps evenly across [start, end] with ±jitter seconds
function distributeTimestamps(
  count: number,
  windowStart: Date,
  windowEnd: Date,
  jitterSecs = 240
): Date[] {
  const totalMs = windowEnd.getTime() - windowStart.getTime()
  const gap = totalMs / (count + 1)
  const timestamps: Date[] = []

  for (let i = 1; i <= count; i++) {
    const base = windowStart.getTime() + gap * i
    const jitter = (Math.random() * 2 - 1) * jitterSecs * 1000
    timestamps.push(new Date(base + jitter))
  }

  return timestamps.sort((a, b) => a.getTime() - b.getTime())
}

// Select inbox using weighted random by health score
function pickInbox(inboxes: Inbox[], rand = Math.random): Inbox {
  const totalWeight = inboxes.reduce((sum, inbox) => sum + Math.max(inbox.health_score, 1), 0)
  let cursor = rand() * totalWeight
  for (const inbox of inboxes) {
    cursor -= Math.max(inbox.health_score, 1)
    if (cursor <= 0) return inbox
  }
  return inboxes[inboxes.length - 1]
}

export async function fillQueue(
  campaign: Campaign,
  recipients: Recipient[]
): Promise<{ queued: number; errors: string[] }> {
  // Load active, non-cooldown inboxes
  const { data: inboxes, error: inboxErr } = await supabaseAdmin
    .from('inboxes')
    .select('*')
    .eq('is_active', true)
    .eq('in_cooldown', false)

  if (inboxErr || !inboxes?.length) {
    return { queued: 0, errors: ['No active inboxes available'] }
  }

  // Filter suppressed recipients
  const emails = recipients.map((r) => r.email.toLowerCase())
  const { data: suppressed } = await supabaseAdmin
    .from('suppressions')
    .select('email')
    .in('email', emails)

  const suppressedSet = new Set((suppressed ?? []).map((s: { email: string }) => s.email.toLowerCase()))
  const eligible = recipients.filter((r) => !suppressedSet.has(r.email.toLowerCase()))

  if (!eligible.length) {
    return { queued: 0, errors: ['All recipients are suppressed'] }
  }

  const [startH, startM] = campaign.send_window_start.split(':').map(Number)
  const [endH, endM] = campaign.send_window_end.split(':').map(Number)

  // Build the window in campaign-local time, then convert back to UTC.
  const timezone = campaign.timezone || 'UTC'
  const anchor = campaign.scheduled_start ? new Date(campaign.scheduled_start) : new Date()
  const zonedAnchor = toZonedTime(anchor, timezone)
  const windowStart = fromZonedTime(
    new Date(
      zonedAnchor.getFullYear(),
      zonedAnchor.getMonth(),
      zonedAnchor.getDate(),
      startH,
      startM,
      0,
      0
    ),
    timezone
  )
  let windowEnd = fromZonedTime(
    new Date(
      zonedAnchor.getFullYear(),
      zonedAnchor.getMonth(),
      zonedAnchor.getDate(),
      endH,
      endM,
      0,
      0
    ),
    timezone
  )

  if (windowEnd <= windowStart) {
    windowEnd = new Date(windowEnd.getTime() + 24 * 60 * 60 * 1000)
  }

  // Distribute timestamps
  const timestamps = distributeTimestamps(eligible.length, windowStart, windowEnd)

  // Track inbox assignment counts (respect daily caps)
  const inboxCapacity: Record<string, number> = {}
  for (const inbox of inboxes) {
    inboxCapacity[inbox.id] = effectiveDailyCap(inbox) - inbox.daily_sent
  }

  const rows: object[] = []
  const errors: string[] = []

  for (let i = 0; i < eligible.length; i++) {
    const recipient = eligible[i]
    const scheduledAt = timestamps[i]

    // Find inbox with remaining capacity
    const availableInboxes = inboxes.filter(
      (inbox) => (inboxCapacity[inbox.id] ?? 0) > 0
    )
    if (!availableInboxes.length) {
      errors.push(`No inbox capacity for recipients after index ${i}`)
      break
    }

    const inbox = pickInbox(availableInboxes)
    inboxCapacity[inbox.id]--

    // Generate a temporary queue ID for seeding mutation (will be replaced by DB)
    const tempId = `${campaign.id}-${recipient.email}-${i}`
    const opts = {
      emojiEnabled: campaign.emoji_enabled,
      recipientName: recipient.name,
    }

    const mutatedSubject = campaign.mutation_enabled
      ? mutateSubject(campaign.subject_template, tempId, opts)
      : campaign.subject_template

    const mutatedHtml = campaign.mutation_enabled
      ? mutateHtmlBody(campaign.html_body, tempId, opts)
      : campaign.html_body

    const mutatedPlain = campaign.mutation_enabled
      ? mutatePlainBody(campaign.plain_body, tempId, opts)
      : campaign.plain_body

    rows.push({
      campaign_id: campaign.id,
      inbox_id: inbox.id,
      recipient_email: recipient.email.toLowerCase(),
      recipient_name: recipient.name ?? null,
      status: 'pending',
      scheduled_at: scheduledAt.toISOString(),
      mutated_subject: mutatedSubject,
      mutated_body_html: mutatedHtml,
      mutated_body_plain: mutatedPlain,
    })
  }

  if (!rows.length) return { queued: 0, errors }

  const { error: insertErr } = await supabaseAdmin.from('email_queue').insert(rows)
  if (insertErr) {
    return { queued: 0, errors: [insertErr.message, ...errors] }
  }

  // Update campaign total_recipients and status
  await supabaseAdmin
    .from('campaigns')
    .update({ total_recipients: rows.length, status: 'scheduled' })
    .eq('id', campaign.id)

  return { queued: rows.length, errors }
}
