# 📧 Internal Email Sending Software — PRD
**Stack:** Next.js · Supabase · Vercel · Zoho Mail (SMTP/API)

---

## 1. Overview

An internal bulk email sending tool that manages 11 Zoho Mail inboxes with a hard cap of 25 emails/day per inbox (275 emails/day total), randomized send windows, syntax mutation for deliverability, and inbox health monitoring — all automated, no manual sending.

---

## 2. Core Constraints

| Parameter | Value |
|---|---|
| Inboxes | 11 Zoho Mail accounts |
| Daily cap per inbox | 25 emails |
| Total daily cap | 275 emails |
| Send style | Fully automated, randomized timing |
| Database | Supabase (Postgres) |
| Deployment | Vercel (+ Vercel Cron Jobs) |
| Auth | Internal only |

---

## 3. Feature Set

### 3.1 Inbox & Account Management

- Store all 11 Zoho inbox credentials (SMTP host, port, email, app password) in Supabase — never hardcoded
- Each inbox has its own row with daily send counter, warmup status, cooldown flag, and health score
- Rotate sending across inboxes intelligently (round-robin + weighted by health score)
- Pause/resume individual inboxes without touching others

**Supabase table: `inboxes`**
```sql
id, email, smtp_host, smtp_port, app_password_encrypted,
daily_sent, daily_cap (default 25), is_active, health_score,
warmup_phase, last_used_at, created_at
```

---

### 3.2 Campaign & Queue Management

- Create campaigns with: subject, HTML body, plain-text body, recipient list, schedule window
- Campaign statuses: `draft → scheduled → sending → paused → completed`
- Per-email queue rows so each send attempt is individually tracked and retryable
- Support CSV upload of recipient lists into Supabase

**Supabase table: `campaigns`**
```sql
id, name, subject_template, html_body, plain_body,
status, total_recipients, sent_count, failed_count,
scheduled_start, scheduled_end, created_at
```

**Supabase table: `email_queue`**
```sql
id, campaign_id, inbox_id, recipient_email, recipient_name,
status (pending/sent/failed/bounced), scheduled_at, sent_at,
mutated_subject, mutated_body, attempts, last_error
```

---

### 3.3 Randomized Send Timing

Every email in the queue gets a unique `scheduled_at` timestamp computed at queue-fill time:

- Define a **send window** per campaign (e.g., 8:00 AM – 6:00 PM)
- Distribute 275 emails across the day with randomized gaps
- Add ± random jitter (e.g., ±0–4 minutes) per email so send times aren't clustered
- Vercel Cron Job polls every 2–5 minutes and dispatches only emails whose `scheduled_at ≤ now`
- Never send more than the cap from any single inbox in a calendar day (UTC or configurable timezone)

**Algorithm sketch:**
```
slots = distribute(total_emails, window_start, window_end)
for each slot:
  jitter = random_seconds(-240, +240)
  email.scheduled_at = slot + jitter
```

---

### 3.4 Syntax Mutation Engine

Automatically vary email copy per send to avoid spam fingerprinting. Applied at queue-fill time, stored in `mutated_subject` / `mutated_body`.

**Mutation techniques:**

| Technique | Example |
|---|---|
| Synonym swap | "get" → "receive / obtain / grab" |
| Punctuation variation | `Hello,` → `Hello!` / `Hi,` |
| Whitespace injection | invisible zero-width chars between words |
| Word order shuffle | safe, non-semantic clause reordering |
| Sentence restructure | active ↔ passive voice on select phrases |
| Filler word rotation | "just wanted to" → "wanted to / reaching out to" |
| Greeting rotation | "Hi {name}" → "Hey {name}" / "Hello {name}" |
| Signature variation | rotate 2–3 signature variants per inbox |
| Number formatting | "10" ↔ "ten" |
| Emoji insertion (optional) | configurable on/off per campaign |

**Implementation:** define a mutation map JSON stored in Supabase or a config file; the mutation function picks randomly at send time using a seeded RNG tied to `email_queue.id` (reproducible for debugging).

---

### 3.5 Deliverability Hardening

Beyond syntax mutation, implement these standard deliverability best practices:

#### DNS (one-time setup, outside codebase)
- [ ] SPF record configured for Zoho
- [ ] DKIM signing enabled in Zoho admin
- [ ] DMARC policy set (`p=none` to start, monitor, then tighten)
- [ ] Custom tracking domain for links (if using)

#### Per-email headers (set in code)
```
Message-ID: <unique-uuid@yourdomain.com>
List-Unsubscribe: <mailto:unsub@yourdomain.com>
X-Mailer: (omit or use a neutral value)
Precedence: bulk  ← only for bulk; omit for 1:1 style sends
```

#### Content rules
- Always include a plain-text version alongside HTML
- Keep image-to-text ratio healthy (avoid image-only emails)
- Include a physical mailing address in footer (CAN-SPAM)
- Include a working unsubscribe link / mechanism
- Avoid spam trigger words (configure a blocklist checked pre-send)
- Keep HTML clean — no excessive nesting, no JavaScript

#### Sending behavior
- **Warmup mode:** for new inboxes, start at 5 emails/day and ramp up by +2/day over 10 days before reaching the 25-cap
- **Cooldown:** if bounce rate > 5% on an inbox, automatically flag it as `cooldown = true` and skip it
- **Rate limiting:** enforce 1 email per inbox per ~10 minutes minimum (no burst sending)
- **Retry logic:** failed sends retry up to 3× with exponential backoff; after 3 failures mark as `failed`

---

### 3.6 Bounce & Reply Handling

- Configure a dedicated reply-to / bounce address per inbox (Zoho supports this)
- Periodically poll inbox via IMAP for bounce notifications and auto-delivery reports
- Parse bounce types: hard bounce (invalid address → suppress immediately) vs soft bounce (temp failure → retry)

**Supabase table: `suppressions`**
```sql
id, email, reason (hard_bounce/unsubscribe/spam_complaint),
source_inbox_id, created_at
```

- Before any email is queued, check `suppressions` table and skip matches

---

### 3.7 Unsubscribe Management

- Every email includes a unique unsubscribe link: `https://yourdomain.com/unsub?token=<jwt>`
- Token encodes `recipient_email + campaign_id`, verified server-side
- On click: add to `suppressions`, show confirmation page, no re-opt-in required
- Honor unsubscribes within 10 business days (CAN-SPAM) — but aim for instant

---

### 3.8 Tracking (Optional / Privacy-Aware)

Configure per campaign whether to enable:

- **Open tracking:** 1×1 tracking pixel (note: unreliable with Apple MPP)
- **Click tracking:** redirect all links through your domain
- Both stored in `email_events` table

**Supabase table: `email_events`**
```sql
id, email_queue_id, event_type (open/click/bounce/unsub),
occurred_at, metadata (link clicked, IP, UA)
```

---

### 3.9 Dashboard (Internal UI)

Simple Next.js admin dashboard (internal, auth-protected):

- **Overview:** total sent today, per-inbox counters vs caps, health scores
- **Campaign list:** status, sent/total, open rate (if tracked)
- **Queue viewer:** filter by status, inbox, campaign; manual retry button
- **Inbox manager:** toggle active, view daily sent, warmup phase indicator
- **Suppression list:** search, manually add/remove
- **Logs:** last 100 send events with status

---

### 3.10 Inbox Health Score

A computed 0–100 score per inbox, recalculated daily:

```
health_score = 100
  - (bounce_rate_7d * 40)       // up to -40 for high bounces
  - (spam_complaint_rate * 30)  // up to -30
  - (days_since_warmup_ok * 2)  // slight penalty if not fully warmed
  + (open_rate_7d * 20)         // up to +20 for good engagement
```

Inboxes below score 40 are auto-paused and flagged for review.

---

## 4. System Architecture

```
[Next.js App on Vercel]
    │
    ├── /app/dashboard          ← Internal UI
    ├── /app/api/campaigns      ← Campaign CRUD
    ├── /app/api/queue          ← Queue management
    ├── /app/api/send           ← Called by cron
    ├── /app/api/unsub          ← Unsubscribe handler
    └── /app/api/track          ← Open/click tracking
    
[Vercel Cron Job] → /api/send every 2 min
    │
    ├── Query email_queue WHERE status=pending AND scheduled_at <= now()
    ├── Check inbox daily cap
    ├── Apply mutation
    ├── Send via Zoho SMTP (nodemailer)
    └── Write result back to email_queue + email_events

[Supabase]
    ├── inboxes
    ├── campaigns
    ├── email_queue
    ├── suppressions
    ├── email_events
    └── Edge Functions (optional: bounce webhook receiver)

[Zoho Mail]
    └── 11 SMTP accounts (TLS, port 587)
```

---

## 5. Supabase Schema (Full)

```sql
-- Inboxes
create table inboxes (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  smtp_host text default 'smtp.zoho.com',
  smtp_port int default 587,
  app_password text not null, -- store encrypted via Supabase Vault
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
create table campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject_template text not null,
  html_body text not null,
  plain_body text not null,
  status text default 'draft', -- draft|scheduled|sending|paused|completed
  total_recipients int default 0,
  sent_count int default 0,
  failed_count int default 0,
  send_window_start time default '08:00',
  send_window_end time default '18:00',
  timezone text default 'UTC',
  scheduled_start timestamptz,
  mutation_enabled boolean default true,
  tracking_enabled boolean default false,
  created_at timestamptz default now()
);

-- Email Queue
create table email_queue (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id),
  inbox_id uuid references inboxes(id),
  recipient_email text not null,
  recipient_name text,
  status text default 'pending', -- pending|sent|failed|bounced|suppressed
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  mutated_subject text,
  mutated_body_html text,
  mutated_body_plain text,
  message_id text, -- the Message-ID header sent
  attempts int default 0,
  last_error text,
  created_at timestamptz default now()
);

-- Suppressions
create table suppressions (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  reason text not null, -- hard_bounce|soft_bounce|unsubscribe|spam_complaint|manual
  source_inbox_id uuid references inboxes(id),
  created_at timestamptz default now()
);

-- Email Events
create table email_events (
  id uuid primary key default gen_random_uuid(),
  email_queue_id uuid references email_queue(id),
  event_type text not null, -- sent|open|click|bounce|unsub
  occurred_at timestamptz default now(),
  metadata jsonb
);

-- Daily counter reset function (run via cron at midnight)
create or replace function reset_daily_counters()
returns void as $$
  update inboxes set daily_sent = 0;
$$ language sql;
```

---

## 6. Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# App
NEXT_PUBLIC_APP_URL=https://yourdomain.vercel.app
CRON_SECRET=                        # shared secret to protect /api/send

# Optional: encryption key for SMTP passwords at rest
ENCRYPTION_KEY=
```

---

## 7. Vercel Cron Config (`vercel.json`)

```json
{
  "crons": [
    {
      "path": "/api/send",
      "schedule": "*/2 * * * *"
    },
    {
      "path": "/api/reset-counters",
      "schedule": "0 0 * * *"
    },
    {
      "path": "/api/health-check",
      "schedule": "0 6 * * *"
    }
  ]
}
```

---

## 8. Key NPM Packages

```json
{
  "nodemailer": "^6.x",           // SMTP sending
  "@supabase/supabase-js": "^2.x",
  "papaparse": "^5.x",            // CSV recipient upload
  "jose": "^5.x",                 // JWT for unsub tokens
  "date-fns": "^3.x",             // timezone-aware scheduling
  "next": "^14.x"
}
```

---

## 9. Build Phases

### Phase 1 — Foundation (Week 1–2)
- [ ] Supabase schema setup + seed 11 inboxes
- [ ] SMTP connection test for all inboxes
- [ ] Basic queue fill logic
- [ ] Vercel cron → `/api/send` → nodemailer

### Phase 2 — Deliverability (Week 2–3)
- [ ] Randomized scheduling algorithm
- [ ] Syntax mutation engine
- [ ] Suppression list check pre-send
- [ ] Plain-text body alongside HTML
- [ ] Proper email headers (Message-ID, List-Unsubscribe)

### Phase 3 — Health & Monitoring (Week 3–4)
- [ ] Warmup mode for inboxes
- [ ] Bounce detection + auto-suppress
- [ ] Health score calculation
- [ ] Daily counter reset cron
- [ ] Retry with exponential backoff

### Phase 4 — Dashboard (Week 4–5)
- [ ] Internal auth (basic or Supabase Auth)
- [ ] Overview stats
- [ ] Campaign manager
- [ ] Queue viewer with manual retry
- [ ] Inbox health dashboard

### Phase 5 — Polish (Week 5+)
- [ ] Open/click tracking (optional)
- [ ] CSV recipient upload
- [ ] Unsubscribe page
- [ ] Spam word pre-check
- [ ] Alerts (Slack/email) for cooldown triggers

---

## 10. Deliverability Checklist (Pre-Launch)

- [ ] SPF record includes Zoho servers
- [ ] DKIM enabled on all 11 inboxes in Zoho admin
- [ ] DMARC record added (`p=none` initially)
- [ ] All inboxes warmed up before full-volume sends
- [ ] Plain-text body present on every email
- [ ] Unsubscribe link working end-to-end
- [ ] Physical address in footer
- [ ] No spam trigger words in templates (test via mail-tester.com)
- [ ] Send volume ramps gradually, not 0→275 on day 1
- [ ] Bounce rate monitored and < 2% before scaling
