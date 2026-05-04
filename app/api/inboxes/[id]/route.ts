import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { testConnection } from '@/lib/smtp'
import { encrypt } from '@/lib/encryption'
import type { Inbox } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json()
  const allowed = ['is_active', 'in_cooldown', 'daily_cap', 'display_name', 'reply_to', 'warmup_phase', 'warmup_day', 'health_score']
  const updates: Record<string, unknown> = Object.fromEntries(
    Object.entries(body).filter(([k]) => allowed.includes(k))
  )

  if (body.app_password) {
    updates.app_password = process.env.ENCRYPTION_KEY ? encrypt(body.app_password) : body.app_password
  }

  const { data, error } = await supabaseAdmin
    .from('inboxes')
    .update(updates)
    .eq('id', params.id)
    .select('id, email, smtp_host, smtp_port, display_name, reply_to, daily_sent, daily_cap, is_active, in_cooldown, warmup_phase, warmup_day, health_score, last_used_at, created_at')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await supabaseAdmin.from('inboxes').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return new NextResponse(null, { status: 204 })
}

// POST /api/inboxes/:id/test — verify SMTP connection
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { data: inbox, error } = await supabaseAdmin
    .from('inboxes')
    .select('*')
    .eq('id', params.id)
    .single()

  if (error || !inbox) return NextResponse.json({ error: 'Inbox not found' }, { status: 404 })

  const result = await testConnection(inbox as Inbox)
  return NextResponse.json(result)
}
