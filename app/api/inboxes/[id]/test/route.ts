import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { testConnection } from '@/lib/smtp'
import type { Inbox } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { data: inbox, error } = await supabaseAdmin
    .from('inboxes')
    .select('*')
    .eq('id', params.id)
    .single()

  if (error || !inbox) return NextResponse.json({ error: 'Inbox not found' }, { status: 404 })

  const result = await testConnection(inbox as Inbox)
  return NextResponse.json(result)
}
