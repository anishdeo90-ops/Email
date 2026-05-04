'use client'
import { useState, useEffect } from 'react'
import type { Suppression } from '@/lib/types'

export default function SuppressionsPage() {
  const [suppressions, setSuppressions] = useState<Suppression[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [email, setEmail] = useState('')
  const [reason, setReason] = useState('manual')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => fetchSuppressions(), 300)
    return () => clearTimeout(t)
  }, [search])

  async function fetchSuppressions() {
    const params = new URLSearchParams()
    if (search) params.set('q', search)
    const res = await fetch(`/api/suppressions?${params}`)
    if (res.ok) {
      const data = await res.json()
      setSuppressions(data.data ?? [])
      setTotal(data.count ?? 0)
    }
  }

  async function addSuppression(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    await fetch('/api/suppressions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, reason }),
    })
    setEmail('')
    setLoading(false)
    fetchSuppressions()
  }

  async function removeSuppression(emailToRemove: string) {
    if (!confirm(`Remove ${emailToRemove} from suppression list?`)) return
    await fetch('/api/suppressions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailToRemove }),
    })
    fetchSuppressions()
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-3xl font-display tracking-tight text-ink">
        Suppressions <span className="text-muted text-2xl font-normal">({total})</span>
      </h1>

      <form onSubmit={addSuppression} className="flex gap-3">
        <input
          type="email"
          placeholder="email@example.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="flex-1 px-3 py-2.5 bg-canvas border border-hairline rounded-lg text-sm text-ink placeholder:text-muted-soft focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
          required
        />
        <select
          value={reason}
          onChange={e => setReason(e.target.value)}
          className="px-3 py-2.5 bg-canvas border border-hairline rounded-lg text-sm text-ink focus:outline-none focus:border-primary transition-colors"
        >
          <option value="manual">Manual</option>
          <option value="unsubscribe">Unsubscribe</option>
          <option value="hard_bounce">Hard bounce</option>
          <option value="spam_complaint">Spam complaint</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <input
        type="text"
        placeholder="Search email..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full px-3 py-2.5 bg-canvas border border-hairline rounded-lg text-sm text-ink placeholder:text-muted-soft focus:outline-none focus:border-primary transition-colors"
      />

      <div className="space-y-1.5">
        {suppressions.map(s => (
          <div key={s.id} className="flex items-center justify-between bg-canvas border border-hairline rounded-xl px-4 py-3">
            <span className="text-sm text-ink">{s.email}</span>
            <div className="flex items-center gap-4">
              <span className="text-xs text-muted">{s.reason}</span>
              <span className="text-xs text-muted-soft">{new Date(s.created_at).toLocaleDateString()}</span>
              <button onClick={() => removeSuppression(s.email)} className="text-xs text-danger hover:text-[#a03030] font-medium transition-colors">Remove</button>
            </div>
          </div>
        ))}
        {!suppressions.length && <p className="text-muted-soft text-sm py-10 text-center">No suppressions</p>}
      </div>
    </div>
  )
}
