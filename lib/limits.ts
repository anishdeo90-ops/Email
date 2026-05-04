import type { Inbox } from './types'

export function effectiveDailyCap(inbox: Pick<Inbox, 'daily_cap' | 'warmup_phase' | 'warmup_day'>): number {
  if (!inbox.warmup_phase) return inbox.daily_cap
  return Math.min(5 + inbox.warmup_day * 2, inbox.daily_cap)
}

export function canUseInbox(inbox: Pick<Inbox, 'is_active' | 'in_cooldown' | 'daily_sent' | 'daily_cap' | 'warmup_phase' | 'warmup_day'>): boolean {
  return inbox.is_active && !inbox.in_cooldown && inbox.daily_sent < effectiveDailyCap(inbox)
}
