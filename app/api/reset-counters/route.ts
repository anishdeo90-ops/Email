import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { advanceWarmupDays } from '@/lib/health'
import { cronAuthOk } from '@/lib/cron-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!cronAuthOk(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabaseAdmin.rpc('reset_daily_counters')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await advanceWarmupDays()

  return NextResponse.json({ ok: true, reset_at: new Date().toISOString() })
}
