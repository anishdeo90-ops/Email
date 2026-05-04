import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { data, error } = await supabaseAdmin
    .from('email_queue')
    .update({
      status: 'pending',
      attempts: 0,
      last_error: null,
      scheduled_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .in('status', ['failed', 'bounced'])
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Item not found or not retryable' }, { status: 404 })
  return NextResponse.json(data)
}
