'use client'
import { useState, useEffect } from 'react'
import type { EmailQueue } from '@/lib/types'

const STATUSES = ['', 'pending', 'sending', 'sent', 'failed', 'bounced', 'suppressed']

function statusColor(s: string) {
  return s === 'sent' ? 'text-success' :
    s === 'failed' ? 'text-danger' :
    s === 'bounced' ? 'text-[#e8763a]' :
    s === 'suppressed' ? 'text-muted-soft' :
    'text-accent-teal'
}

type QueueItem = EmailQueue & {
  campaigns?: { name: string }
  inboxes?: { email: string }
}

export default function QueuePage() {
  const [items, setItems] = useState<QueueItem[]>([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  useEffect(() => { fetchQueue() }, [status, page])

  async function fetchQueue() {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '50' })
    if (status) params.set('status', status)
    const res = await fetch(`/api/queue?${params}`)
    if (res.ok) {
      const data = await res.json()
      setItems(data.data ?? [])
      setTotal(data.count ?? 0)
    }
    setLoading(false)
  }

  async function retry(id: string) {
    await fetch(`/api/queue/${id}/retry`, { method: 'POST' })
    fetchQueue()
  }

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-3xl font-display tracking-tight text-ink">
          Queue <span className="text-muted text-2xl font-normal">({total})</span>
        </h1>
        <div className="flex gap-1.5 flex-wrap">
          {STATUSES.map(s => (
            <button
              key={s || 'all'}
              onClick={() => { setStatus(s); setPage(1) }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                status === s
                  ? 'bg-surface-strong text-ink border border-surface-strong'
                  : 'border border-hairline text-muted hover:bg-surface-soft'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-hairline">
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Recipient</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Campaign</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Inbox</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Scheduled</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Status</th>
              <th className="pb-3 text-xs font-medium text-muted uppercase tracking-widest">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {items.map(item => (
              <tr key={item.id}>
                <td className="py-3 pr-4">
                  <div className="text-ink">{item.recipient_name ?? item.recipient_email}</div>
                  {item.recipient_name && <div className="text-xs text-muted-soft">{item.recipient_email}</div>}
                  {item.last_error && <div className="text-xs text-danger truncate max-w-[200px]">{item.last_error}</div>}
                </td>
                <td className="py-3 pr-4 text-muted truncate max-w-[150px]">{item.campaigns?.name ?? '-'}</td>
                <td className="py-3 pr-4 text-muted-soft text-xs truncate max-w-[150px]">{item.inboxes?.email ?? '-'}</td>
                <td className="py-3 pr-4 text-muted-soft text-xs whitespace-nowrap tabular-nums">
                  {new Date(item.scheduled_at).toLocaleString()}
                </td>
                <td className={`py-3 pr-4 text-xs font-medium ${statusColor(item.status)}`}>{item.status}</td>
                <td className="py-3">
                  {['failed', 'bounced'].includes(item.status) && (
                    <button onClick={() => retry(item.id)} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">
                      Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p className="text-muted text-sm py-6 text-center">Loading...</p>}
        {!loading && !items.length && <p className="text-muted-soft text-sm py-10 text-center">No items</p>}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setPage(p => Math.max(1, p - 1))}
          disabled={page === 1}
          className="px-3 py-1.5 border border-hairline text-body hover:bg-surface-soft rounded-lg text-sm transition-colors disabled:opacity-30"
        >
          Prev
        </button>
        <span className="text-sm text-muted tabular-nums">Page {page}</span>
        <button
          onClick={() => setPage(p => p + 1)}
          disabled={items.length < 50}
          className="px-3 py-1.5 border border-hairline text-body hover:bg-surface-soft rounded-lg text-sm transition-colors disabled:opacity-30"
        >
          Next
        </button>
      </div>
    </div>
  )
}
