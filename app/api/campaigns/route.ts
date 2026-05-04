import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('campaigns')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const {
    name, subject_template, html_body, plain_body,
    send_window_start, send_window_end, timezone,
    scheduled_start, mutation_enabled, tracking_enabled,
    emoji_enabled, footer_address,
  } = body

  if (!name || !subject_template || !html_body || !plain_body) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('campaigns')
    .insert({
      name, subject_template, html_body, plain_body,
      send_window_start: send_window_start ?? '08:00',
      send_window_end: send_window_end ?? '18:00',
      timezone: timezone ?? 'UTC',
      scheduled_start: scheduled_start ?? null,
      mutation_enabled: mutation_enabled ?? true,
      tracking_enabled: tracking_enabled ?? false,
      emoji_enabled: emoji_enabled ?? false,
      footer_address: footer_address ?? null,
      status: 'draft',
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
