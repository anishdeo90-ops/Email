import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { testConnection } from '@/lib/smtp'
import { encrypt } from '@/lib/encryption'
import type { Inbox } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('inboxes')
    .select('id, email, smtp_host, smtp_port, display_name, reply_to, daily_sent, daily_cap, is_active, in_cooldown, warmup_phase, warmup_day, health_score, last_used_at, created_at')
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { email, app_password, smtp_host, smtp_port, display_name, reply_to, warmup_phase } = body

  if (!email || !app_password) {
    return NextResponse.json({ error: 'email and app_password are required' }, { status: 400 })
  }

  const storedPassword = process.env.ENCRYPTION_KEY ? encrypt(app_password) : app_password

  const { data, error } = await supabaseAdmin
    .from('inboxes')
    .insert({
      email: email.toLowerCase(),
      app_password: storedPassword,
      smtp_host: smtp_host ?? 'smtp.zoho.com',
      smtp_port: smtp_port ?? 587,
      display_name: display_name ?? null,
      reply_to: reply_to ?? null,
      warmup_phase: warmup_phase ?? false,
      warmup_day: warmup_phase ? 0 : 0,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
