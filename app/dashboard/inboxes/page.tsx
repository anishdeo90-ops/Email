'use client'
import { useState, useEffect } from 'react'
import type { Inbox } from '@/lib/types'

function healthColor(score: number) {
  if (score >= 70) return 'text-success'
  if (score >= 40) return 'text-warn'
  return 'text-danger'
}

const input = 'w-full px-3 py-2.5 bg-canvas border border-hairline rounded-lg text-sm text-ink placeholder:text-muted-soft focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors'

export default function InboxesPage() {
  const [inboxes, setInboxes] = useState<Inbox[]>([])
  const [showForm, setShowForm] = useState(false)
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; error?: string }>>({})
  const [form, setForm] = useState({
    email: '', app_password: '', display_name: '', reply_to: '',
    smtp_host: 'smtp.zoho.com', smtp_port: '587', warmup_phase: false,
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchInboxes() }, [])

  async function fetchInboxes() {
    const res = await fetch('/api/inboxes')
    if (res.ok) setInboxes(await res.json())
  }

  async function toggle(id: string, field: 'is_active' | 'in_cooldown', current: boolean) {
    await fetch(`/api/inboxes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: !current }),
    })
    fetchInboxes()
  }

  async function testInbox(id: string) {
    setTestResults(r => ({ ...r, [id]: { ok: false } }))
    const res = await fetch(`/api/inboxes/${id}/test`, { method: 'POST' })
    const data = await res.json()
    setTestResults(r => ({ ...r, [id]: data }))
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/inboxes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        smtp_port: parseInt(form.smtp_port),
        display_name: form.display_name || null,
        reply_to: form.reply_to || null,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowForm(false)
      fetchInboxes()
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display tracking-tight text-ink">Inboxes</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors"
        >
          + Add Inbox
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-surface-card border border-hairline rounded-xl p-6 space-y-5">
          <h2 className="text-sm font-medium text-muted uppercase tracking-widest">Add Zoho Inbox</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              { label: 'Email *', key: 'email', type: 'email' },
              { label: 'App Password *', key: 'app_password', type: 'password' },
              { label: 'Display Name', key: 'display_name' },
              { label: 'Reply-To', key: 'reply_to', type: 'email' },
              { label: 'SMTP Host', key: 'smtp_host' },
              { label: 'SMTP Port', key: 'smtp_port', type: 'number' },
            ].map(({ label, key, type }) => (
              <div key={key} className="space-y-1.5">
                <label className="text-sm font-medium text-muted">{label}</label>
                <input
                  type={type ?? 'text'}
                  value={form[key as keyof typeof form] as string}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  className={input}
                  required={label.includes('*')}
                />
              </div>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-body cursor-pointer">
            <input type="checkbox" checked={form.warmup_phase} onChange={e => setForm(f => ({ ...f, warmup_phase: e.target.checked }))} className="accent-primary" />
            Start in warmup mode (ramps from 5 emails/day)
          </label>
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
              {saving ? 'Adding...' : 'Add Inbox'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-hairline text-body hover:bg-surface-soft rounded-lg text-sm transition-colors">Cancel</button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-hairline">
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Email</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Sent/Cap</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Health</th>
              <th className="pb-3 pr-4 text-xs font-medium text-muted uppercase tracking-widest">Status</th>
              <th className="pb-3 text-xs font-medium text-muted uppercase tracking-widest">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {inboxes.map(inbox => (
              <tr key={inbox.id} className="py-3">
                <td className="py-3.5 pr-4">
                  <div className="font-medium text-ink">{inbox.email}</div>
                  {inbox.warmup_phase && <div className="text-xs text-warn mt-0.5">Warmup day {inbox.warmup_day}</div>}
                </td>
                <td className="py-3.5 pr-4 text-muted-soft tabular-nums">{inbox.daily_sent}/{inbox.daily_cap}</td>
                <td className={`py-3.5 pr-4 font-semibold tabular-nums ${healthColor(inbox.health_score)}`}>{inbox.health_score}</td>
                <td className="py-3.5 pr-4">
                  {inbox.in_cooldown ? (
                    <span className="text-danger text-xs font-medium uppercase tracking-wide">Cooldown</span>
                  ) : inbox.is_active ? (
                    <span className="text-success text-xs font-medium uppercase tracking-wide">Active</span>
                  ) : (
                    <span className="text-muted-soft text-xs font-medium uppercase tracking-wide">Paused</span>
                  )}
                </td>
                <td className="py-3.5 flex gap-2 flex-wrap">
                  <button
                    onClick={() => toggle(inbox.id, 'is_active', inbox.is_active)}
                    className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors"
                  >
                    {inbox.is_active ? 'Pause' : 'Resume'}
                  </button>
                  {inbox.in_cooldown && (
                    <button onClick={() => toggle(inbox.id, 'in_cooldown', true)} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">
                      Clear Cooldown
                    </button>
                  )}
                  <button onClick={() => testInbox(inbox.id)} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">
                    Test SMTP
                  </button>
                  {testResults[inbox.id] && (
                    <span className={`text-xs px-2.5 py-1 rounded-md font-medium ${testResults[inbox.id].ok ? 'text-success' : 'text-danger'}`}>
                      {testResults[inbox.id].ok ? 'OK' : testResults[inbox.id].error ?? 'Failed'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!inboxes.length && <p className="text-muted-soft text-sm py-10 text-center">No inboxes yet. Add your Zoho accounts above.</p>}
      </div>
    </div>
  )
}
