import { NextRequest, NextResponse } from 'next/server'
import { recalculateHealthScores } from '@/lib/health'
import { cronAuthOk } from '@/lib/cron-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!cronAuthOk(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await recalculateHealthScores()

  return NextResponse.json({ ok: true, checked_at: new Date().toISOString() })
}
