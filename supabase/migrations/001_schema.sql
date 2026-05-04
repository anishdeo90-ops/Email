-- Inboxes
create table if not exists inboxes (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  smtp_host text default 'smtp.zoho.com',
  smtp_port int default 587,
  app_password text not null,
  display_name text,
  reply_to text,
  daily_sent int default 0,
  daily_cap int default 25,
  is_active boolean default true,
  in_cooldown boolean default false,
  warmup_phase boolean default false,
  warmup_day int default 0,
  health_score int default 100,
  last_used_at timestamptz,
  created_at timestamptz default now()
);

-- Campaigns
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject_template text not null,
  html_body text not null,
  plain_body text not null,
  status text default 'draft',
  total_recipients int default 0,
  sent_count int default 0,
  failed_count int default 0,
  send_window_start time default '08:00',
  send_window_end time default '18:00',
  timezone text default 'UTC',
  scheduled_start timestamptz,
  mutation_enabled boolean default true,
  tracking_enabled boolean default false,
  emoji_enabled boolean default false,
  footer_address text,
  created_at timestamptz default now()
);

-- Email Queue
create table if not exists email_queue (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  inbox_id uuid references inboxes(id),
  recipient_email text not null,
  recipient_name text,
  status text default 'pending',
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  mutated_subject text,
  mutated_body_html text,
  mutated_body_plain text,
  message_id text,
  attempts int default 0,
  last_error text,
  created_at timestamptz default now()
);

-- Suppressions
create table if not exists suppressions (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  reason text not null,
  source_inbox_id uuid references inboxes(id),
  created_at timestamptz default now()
);

-- Email Events
create table if not exists email_events (
  id uuid primary key default gen_random_uuid(),
  email_queue_id uuid references email_queue(id) on delete cascade,
  event_type text not null,
  occurred_at timestamptz default now(),
  metadata jsonb
);

-- Indexes for performance
create index if not exists idx_email_queue_status_scheduled on email_queue(status, scheduled_at);
create index if not exists idx_email_queue_campaign on email_queue(campaign_id);
create index if not exists idx_email_queue_inbox on email_queue(inbox_id);
create index if not exists idx_email_events_queue_id on email_events(email_queue_id);
create index if not exists idx_suppressions_email on suppressions(email);

-- Daily counter reset
create or replace function reset_daily_counters()
returns void as $$
  update inboxes set daily_sent = 0;
$$ language sql;
