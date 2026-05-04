import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { fillQueue } from '@/lib/scheduler'
import Papa from 'papaparse'
import type { Campaign } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// POST /api/campaigns/:id/queue — fill queue from JSON recipients
// POST /api/campaigns/:id/queue?csv=1 — fill queue from CSV body
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { data: campaign, error: campErr } = await supabaseAdmin
    .from('campaigns')
    .select('*')
    .eq('id', params.id)
    .single()

  if (campErr || !campaign) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
  }

  if (!['draft', 'scheduled'].includes(campaign.status)) {
    return NextResponse.json(
      { error: `Cannot queue a campaign with status: ${campaign.status}` },
      { status: 400 }
    )
  }

  const isCsv = req.nextUrl.searchParams.get('csv') === '1'
  let recipients: { email: string; name?: string }[] = []

  if (isCsv) {
    const text = await req.text()
    const { data } = Papa.parse<{ email: string; name?: string }>(text, {
      header: true,
      skipEmptyLines: true,
    })
    recipients = data
      .filter((r) => r.email)
      .map((r) => ({ email: r.email.trim(), name: r.name?.trim() }))
  } else {
    const body = await req.json()
    recipients = body.recipients ?? []
  }

  if (!recipients.length) {
    return NextResponse.json({ error: 'No recipients provided' }, { status: 400 })
  }

  const result = await fillQueue(campaign as Campaign, recipients)
  return NextResponse.json(result, { status: result.queued > 0 ? 201 : 400 })
}

// GET /api/campaigns/:id/queue — summary stats
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { data: counts, error } = await supabaseAdmin
    .from('email_queue')
    .select('status')
    .eq('campaign_id', params.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const summary: Record<string, number> = {}
  for (const row of counts ?? []) {
    summary[row.status] = (summary[row.status] ?? 0) + 1
  }
  return NextResponse.json(summary)
}
