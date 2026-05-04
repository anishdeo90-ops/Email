# Master Plan

## What This Project Is

Internal email sending software for Zoho inbox rotation, campaign scheduling, warmup, suppression management, and basic deliverability safeguards.

Stack:
- Next.js 14
- Supabase Postgres
- Vercel deployment
- Zoho Mail SMTP

Goal:
- Send controlled outbound campaigns from 11 Zoho inboxes
- Keep per-inbox volume capped at 25/day
- Spread sends across the day with randomized timing
- Track campaign, queue, inbox, and suppression state in Supabase

## Product Requirements

### Inbox Management
- Store every inbox in Supabase
- Never hardcode SMTP credentials in app code
- Track:
  - email
  - smtp host
  - smtp port
  - encrypted app password
  - daily sent count
  - daily cap
  - active / inactive state
  - cooldown state
  - warmup state
  - warmup day
  - health score
  - last used time

### Campaign Management
- Create campaigns with:
  - name
  - subject template
  - HTML body
  - plain text body
  - send window
  - timezone
  - scheduled start
  - mutation toggle
  - tracking toggle
  - footer address
- Support campaign states:
  - draft
  - scheduled
  - sending
  - paused
  - completed

### Queue Management
- Create one queue row per recipient
- Track:
  - campaign id
  - inbox id
  - recipient email
  - recipient name
  - status
  - scheduled time
  - sent time
  - attempts
  - last error
  - mutated subject and body

### Sending Rules
- Max 25 emails per inbox per day
- Warmup ramps from 5/day upward by 2/day
- Minimum gap of 10 minutes per inbox between sends
- Randomized schedule times inside campaign window
- Retry failed sends up to 3 times
- Auto-skip inboxes in cooldown
- Suppression list must block sends before queue insertion

### Deliverability Rules
- Use plain text plus HTML
- Include unsubscribe mechanism
- Include message id
- Use reply-to when configured
- Keep SMTP secrets encrypted when encryption key is configured
- Respect health score and cooldown flags

### Admin UI
- Dashboard overview
- Campaign CRUD
- Inbox CRUD and SMTP test
- Queue viewer with retry
- Suppression list management
- Logout and login flow

## Current Database Tables

### `inboxes`
- id
- email
- smtp_host
- smtp_port
- app_password
- display_name
- reply_to
- daily_sent
- daily_cap
- is_active
- in_cooldown
- warmup_phase
- warmup_day
- health_score
- last_used_at
- created_at

### `campaigns`
- id
- name
- subject_template
- html_body
- plain_body
- status
- total_recipients
- sent_count
- failed_count
- send_window_start
- send_window_end
- timezone
- scheduled_start
- mutation_enabled
- tracking_enabled
- emoji_enabled
- footer_address
- created_at

### `email_queue`
- id
- campaign_id
- inbox_id
- recipient_email
- recipient_name
- status
- scheduled_at
- sent_at
- mutated_subject
- mutated_body_html
- mutated_body_plain
- message_id
- attempts
- last_error
- created_at

### `suppressions`
- id
- email
- reason
- source_inbox_id
- created_at

### `email_events`
- id
- email_queue_id
- event_type
- occurred_at
- metadata

## Build And Run Checklist

### 1. Environment Setup
- Set `NEXT_PUBLIC_SUPABASE_URL`
- Set `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Set `SUPABASE_SERVICE_ROLE_KEY`
- Set `NEXT_PUBLIC_APP_URL`
- Set `ADMIN_PASSWORD`
- Set `CRON_SECRET`
- Set `ENCRYPTION_KEY` for password encryption

### 2. Supabase Setup
- Create the schema tables
- Apply the functions migration
- Confirm RLS and permissions match your auth model
- Seed the 11 inbox rows

### 3. Inbox Setup
- Add each Zoho inbox
- Confirm SMTP host and port
- Store app password
- Run SMTP test for each inbox
- Verify warmup flags and cooldown flags

### 4. Campaign Setup
- Create a campaign
- Add subject template
- Add HTML body
- Add plain text body
- Set send window
- Set campaign timezone
- Decide whether mutation is enabled
- Decide whether tracking is enabled

### 5. Queue Fill
- Upload or submit recipient list
- Check suppressions before insertion
- Insert queue rows with scheduled timestamps
- Assign inboxes with remaining capacity

### 6. Production Send
- Deploy to Vercel
- Configure cron to call `/api/send`
- Protect cron with `CRON_SECRET`
- Confirm `/api/reset-counters` and `/api/health-check` are protected too

### 7. Ongoing Operations
- Watch daily inbox counters
- Watch cooldown flags
- Watch retry counts
- Review queue failures
- Review suppression list
- Review health scores

## Step By Step: Bring It Online

### Step 1
Set up the `.env.local` values and confirm the app starts locally.

### Step 2
Apply the Supabase migrations and confirm the tables exist.

### Step 3
Add the 11 inboxes through the dashboard or directly in Supabase.

### Step 4
Run SMTP tests for every inbox and confirm the credentials are valid.

### Step 5
Create one test campaign with a small recipient list.

### Step 6
Fill the queue and confirm the rows are created with `pending` status.

### Step 7
Run `/api/send` with the cron secret and confirm sends are claimed and marked sent.

### Step 8
Check the dashboard:
- Overview
- Campaigns
- Inboxes
- Queue
- Suppressions

### Step 9
After the first successful send cycle, verify:
- daily counters increment
- retries work
- unsubscribe works
- suppressed recipients are skipped
- campaign status advances correctly

### Step 10
Move from local to Vercel:
- deploy app
- set production env vars
- create Vercel cron jobs
- test protected routes

## What Was Fixed

### Security And Auth
- Replaced raw admin-password cookie storage with a signed session token
- Made middleware fail closed in production when auth config is missing
- Protected cron endpoints with bearer-token validation

### Sending Safety
- Added atomic inbox slot reservation before SMTP send
- Prevented overlapping cron runs from double-sending the same row
- Enforced the 10-minute inbox gap with database-backed reservation
- Applied warmup cap logic at send time, not only when queueing

### Unsubscribe Flow
- Fixed unsubscribe token handling so it carries queue id, campaign id, and email
- Fixed the unsubscribe event write so it uses a real queue id
- Added a real unsubscribe token generator and verifier

### Campaign Completion
- Fixed campaign completion logic so `sending` rows do not get treated as finished too early

### Timezone Handling
- Campaign send windows now respect the campaign timezone instead of defaulting to server local time

### Route Stability
- Marked runtime API routes as dynamic node routes so Next build does not try to treat them like static pages

### UI Cleanup
- Cleaned corrupted user-facing text in the dashboard and login screens
- Kept the dashboard pages build-safe and route-safe

## Operational Notes

- Keep `ENCRYPTION_KEY` set in production
- Keep `ADMIN_PASSWORD` strong and private
- Keep `CRON_SECRET` unique and private
- Do not raise inbox caps casually
- Do not disable suppression checks
- Do not send from inboxes in cooldown
- Use warmup mode for new inboxes
- Review bounce and complaint signals before scaling volume

## Verification Status

Last checked:
- Production build passes
- Protected dashboard routes work after login
- `/api/send` returns `200` with the cron bearer token
- `/api/send` returns `401` without the cron bearer token

## Next Work

1. Add real bounce ingestion
2. Add queue import from CSV in the UI
3. Add health score history
4. Add a better send logs screen
5. Add one-click reset for a single inbox
6. Add scheduled campaign editing with validation
