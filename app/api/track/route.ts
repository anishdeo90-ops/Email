import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
)

export async function GET(req: NextRequest) {
  const queueId = req.nextUrl.searchParams.get('id')
  const type = req.nextUrl.searchParams.get('t') ?? 'open'

  if (queueId) {
    void supabaseAdmin.from('email_events').insert({
      email_queue_id: queueId,
      event_type: type === 'click' ? 'click' : 'open',
      metadata: {
        ip: req.headers.get('x-forwarded-for'),
        ua: req.headers.get('user-agent'),
      },
    })
  }

  return new NextResponse(PIXEL, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
    },
  })
}
