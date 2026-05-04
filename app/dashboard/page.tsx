import { supabaseAdmin } from '@/lib/supabase'

async function getStats() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [{ data: inboxes }, { data: campaigns }, { data: events }] = await Promise.all([
    supabaseAdmin
      .from('inboxes')
      .select('id, email, daily_sent, daily_cap, is_active, in_cooldown, health_score, warmup_phase'),
    supabaseAdmin
      .from('campaigns')
      .select('id, name, status, sent_count, failed_count, total_recipients')
      .order('created_at', { ascending: false })
      .limit(5),
    supabaseAdmin
      .from('email_events')
      .select('event_type')
      .gte('occurred_at', today.toISOString()),
  ])

  const inboxList = inboxes ?? []
  const totalSentToday = inboxList.reduce((s: number, i: { daily_sent: number }) => s + i.daily_sent, 0)
  const totalCap = inboxList.reduce((s: number, i: { daily_cap: number }) => s + i.daily_cap, 0)
  const activeInboxes = inboxList.filter((i: { is_active: boolean; in_cooldown: boolean }) => i.is_active && !i.in_cooldown).length
  const opens = (events ?? []).filter((e: { event_type: string }) => e.event_type === 'open').length

  return { inboxList, campaigns: campaigns ?? [], totalSentToday, totalCap, activeInboxes, opens }
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-surface-card border border-hairline rounded-xl p-6">
      <p className="text-xs font-medium text-muted uppercase tracking-widest">{label}</p>
      <p className="text-4xl font-display mt-2 text-ink tracking-tight">{value}</p>
      {sub && <p className="text-sm text-muted-soft mt-1">{sub}</p>}
    </div>
  )
}

function healthColor(score: number) {
  if (score >= 70) return 'text-success'
  if (score >= 40) return 'text-warn'
  return 'text-danger'
}

export default async function DashboardPage() {
  const { inboxList, campaigns, totalSentToday, totalCap, activeInboxes, opens } = await getStats()

  return (
    <div className="space-y-8 max-w-7xl">
      <h1 className="text-3xl font-display tracking-tight text-ink">Overview</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Sent Today" value={totalSentToday} sub={`of ${totalCap} cap`} />
        <StatCard label="Active Inboxes" value={activeInboxes} sub={`of ${inboxList.length} total`} />
        <StatCard label="Opens Today" value={opens} />
        <StatCard label="Campaigns" value={campaigns.length} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-surface-card border border-hairline rounded-xl p-6">
          <h2 className="text-sm font-medium text-muted uppercase tracking-widest mb-5">Inbox Status</h2>
          <div className="space-y-3">
            {inboxList.map((inbox: { id: string; email: string; daily_sent: number; daily_cap: number; health_score: number; is_active: boolean; in_cooldown: boolean; warmup_phase: boolean }) => (
              <div key={inbox.id} className="flex items-center justify-between text-sm">
                <span className="text-body truncate max-w-[200px]">{inbox.email}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted-soft tabular-nums">{inbox.daily_sent}/{inbox.daily_cap}</span>
                  <span className={`font-medium tabular-nums ${healthColor(inbox.health_score)}`}>{inbox.health_score}</span>
                  {inbox.in_cooldown && <span className="text-danger text-xs font-medium uppercase tracking-wide">Cooldown</span>}
                  {inbox.warmup_phase && <span className="text-warn text-xs font-medium uppercase tracking-wide">Warmup</span>}
                  {!inbox.is_active && <span className="text-muted-soft text-xs font-medium uppercase tracking-wide">Off</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface-card border border-hairline rounded-xl p-6">
          <h2 className="text-sm font-medium text-muted uppercase tracking-widest mb-5">Recent Campaigns</h2>
          <div className="space-y-3">
            {campaigns.map((c: { id: string; name: string; status: string; sent_count: number; total_recipients: number; failed_count: number }) => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <span className="text-body truncate max-w-[200px]">{c.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted-soft tabular-nums">{c.sent_count}/{c.total_recipients}</span>
                  <span className={
                    c.status === 'completed' ? 'text-success font-medium' :
                    c.status === 'sending' ? 'text-accent-teal font-medium' :
                    c.status === 'paused' ? 'text-warn font-medium' :
                    'text-muted'
                  }>{c.status}</span>
                </div>
              </div>
            ))}
            {!campaigns.length && <p className="text-muted-soft text-sm">No campaigns yet</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
