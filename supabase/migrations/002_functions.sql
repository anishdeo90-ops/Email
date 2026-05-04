-- Increment campaign sent_count atomically
create or replace function increment_campaign_sent(campaign_id_arg uuid)
returns void as $$
  update campaigns set sent_count = sent_count + 1 where id = campaign_id_arg;
$$ language sql;

-- Increment campaign failed_count atomically
create or replace function increment_campaign_failed(campaign_id_arg uuid)
returns void as $$
  update campaigns set failed_count = failed_count + 1 where id = campaign_id_arg;
$$ language sql;

-- Mark campaign as completed if all recipients processed
create or replace function maybe_complete_campaign(campaign_id_arg uuid)
returns void as $$
declare
  pending_count int;
  camp_status text;
begin
  select status into camp_status from campaigns where id = campaign_id_arg;
  if camp_status not in ('sending', 'scheduled') then return; end if;

  select count(*) into pending_count
  from email_queue
  where campaign_id = campaign_id_arg and status in ('pending', 'sending');

  if pending_count = 0 then
    update campaigns set status = 'completed' where id = campaign_id_arg;
  end if;
end;
$$ language plpgsql;

-- Atomically reserve one send slot for an inbox before SMTP delivery.
-- This protects caps and the per-inbox send gap when cron invocations overlap.
create or replace function reserve_inbox_send(inbox_id_arg uuid)
returns boolean as $$
declare
  updated_count int;
begin
  update inboxes
  set daily_sent = daily_sent + 1,
      last_used_at = now()
  where id = inbox_id_arg
    and is_active = true
    and in_cooldown = false
    and daily_sent < case
      when warmup_phase = true then least(5 + warmup_day * 2, daily_cap)
      else daily_cap
    end
    and (
      last_used_at is null
      or last_used_at <= now() - interval '10 minutes'
    );

  get diagnostics updated_count = row_count;
  return updated_count = 1;
end;
$$ language plpgsql;
