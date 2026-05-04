export interface Inbox {
  id: string
  email: string
  smtp_host: string
  smtp_port: number
  app_password: string
  display_name: string | null
  reply_to: string | null
  daily_sent: number
  daily_cap: number
  is_active: boolean
  in_cooldown: boolean
  warmup_phase: boolean
  warmup_day: number
  health_score: number
  last_used_at: string | null
  created_at: string
}

export interface Campaign {
  id: string
  name: string
  subject_template: string
  html_body: string
  plain_body: string
  status: 'draft' | 'scheduled' | 'sending' | 'paused' | 'completed'
  total_recipients: number
  sent_count: number
  failed_count: number
  send_window_start: string
  send_window_end: string
  timezone: string
  scheduled_start: string | null
  mutation_enabled: boolean
  tracking_enabled: boolean
  emoji_enabled: boolean
  footer_address: string | null
  created_at: string
}

export interface EmailQueue {
  id: string
  campaign_id: string
  inbox_id: string
  recipient_email: string
  recipient_name: string | null
  status: 'pending' | 'sending' | 'sent' | 'failed' | 'bounced' | 'suppressed'
  scheduled_at: string
  sent_at: string | null
  mutated_subject: string | null
  mutated_body_html: string | null
  mutated_body_plain: string | null
  message_id: string | null
  attempts: number
  last_error: string | null
  created_at: string
}

export interface Suppression {
  id: string
  email: string
  reason: 'hard_bounce' | 'soft_bounce' | 'unsubscribe' | 'spam_complaint' | 'manual'
  source_inbox_id: string | null
  created_at: string
}

export interface EmailEvent {
  id: string
  email_queue_id: string
  event_type: 'sent' | 'open' | 'click' | 'bounce' | 'unsub'
  occurred_at: string
  metadata: Record<string, unknown> | null
}
