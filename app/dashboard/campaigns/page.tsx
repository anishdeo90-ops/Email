'use client'
import { useState, useEffect } from 'react'
import type { Campaign } from '@/lib/types'

function statusBadge(s: string) {
  return s === 'completed' ? 'bg-[#e8f5ea] text-[#2a7d3a]' :
    s === 'sending' ? 'bg-[#e3f1f0] text-[#2d7a6e]' :
    s === 'paused' ? 'bg-[#fdf3dc] text-[#7a5a00]' :
    s === 'scheduled' ? 'bg-[#f0eaf5] text-[#6b4a8a]' :
    'bg-surface-strong text-muted'
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    name: '', subject_template: '', html_body: '', plain_body: '',
    send_window_start: '08:00', send_window_end: '18:00',
    mutation_enabled: true, emoji_enabled: false,
    footer_address: '', scheduled_start: '',
  })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { fetchCampaigns() }, [])

  async function fetchCampaigns() {
    const res = await fetch('/api/campaigns')
    if (res.ok) setCampaigns(await res.json())
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, footer_address: form.footer_address || null, scheduled_start: form.scheduled_start || null }),
    })
    setSaving(false)
    if (res.ok) {
      setShowForm(false)
      setMsg('Campaign created')
      fetchCampaigns()
    } else {
      const err = await res.json()
      setMsg(err.error ?? 'Failed')
    }
  }

  async function patchStatus(id: string, status: string) {
    await fetch(`/api/campaigns/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    fetchCampaigns()
  }

  async function deleteCampaign(id: string) {
    if (!confirm('Delete this campaign and all queued emails?')) return
    await fetch(`/api/campaigns/${id}`, { method: 'DELETE' })
    fetchCampaigns()
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display tracking-tight text-ink">Campaigns</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors"
        >
          + New Campaign
        </button>
      </div>

      {msg && <p className="text-sm text-accent-teal">{msg}</p>}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-surface-card border border-hairline rounded-xl p-6 space-y-5">
          <h2 className="text-sm font-medium text-muted uppercase tracking-widest">Create Campaign</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Name" required>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={input} required />
            </Field>
            <Field label="Subject template">
              <input value={form.subject_template} onChange={e => setForm(f => ({ ...f, subject_template: e.target.value }))} className={input} placeholder="Hi {name}, ..." required />
            </Field>
            <Field label="Send window start">
              <input type="time" value={form.send_window_start} onChange={e => setForm(f => ({ ...f, send_window_start: e.target.value }))} className={input} />
            </Field>
            <Field label="Send window end">
              <input type="time" value={form.send_window_end} onChange={e => setForm(f => ({ ...f, send_window_end: e.target.value }))} className={input} />
            </Field>
            <Field label="Scheduled start (optional)">
              <input type="datetime-local" value={form.scheduled_start} onChange={e => setForm(f => ({ ...f, scheduled_start: e.target.value }))} className={input} />
            </Field>
            <Field label="Footer address (CAN-SPAM)">
              <input value={form.footer_address} onChange={e => setForm(f => ({ ...f, footer_address: e.target.value }))} className={input} />
            </Field>
          </div>
          <Field label="HTML body">
            <textarea value={form.html_body} onChange={e => setForm(f => ({ ...f, html_body: e.target.value }))} className={input + ' h-32 resize-y font-mono text-xs'} required />
          </Field>
          <Field label="Plain text body">
            <textarea value={form.plain_body} onChange={e => setForm(f => ({ ...f, plain_body: e.target.value }))} className={input + ' h-20 resize-y font-mono text-xs'} required />
          </Field>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm text-body cursor-pointer">
              <input type="checkbox" checked={form.mutation_enabled} onChange={e => setForm(f => ({ ...f, mutation_enabled: e.target.checked }))} className="accent-primary" />
              Mutation enabled
            </label>
            <label className="flex items-center gap-2 text-sm text-body cursor-pointer">
              <input type="checkbox" checked={form.emoji_enabled} onChange={e => setForm(f => ({ ...f, emoji_enabled: e.target.checked }))} className="accent-primary" />
              Emoji in subject
            </label>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
              {saving ? 'Creating...' : 'Create'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-hairline text-body hover:bg-surface-soft rounded-lg text-sm transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {campaigns.map(c => (
          <div key={c.id} className="bg-canvas border border-hairline rounded-xl p-4 flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-ink truncate">{c.name}</p>
              <p className="text-sm text-muted truncate">{c.subject_template}</p>
            </div>
            <div className="text-sm text-muted-soft tabular-nums">{c.sent_count}/{c.total_recipients}</div>
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusBadge(c.status)}`}>{c.status}</span>
            <div className="flex gap-2">
              {c.status === 'draft' && (
                <button onClick={() => patchStatus(c.id, 'scheduled')} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">Schedule</button>
              )}
              {c.status === 'sending' && (
                <button onClick={() => patchStatus(c.id, 'paused')} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">Pause</button>
              )}
              {c.status === 'paused' && (
                <button onClick={() => patchStatus(c.id, 'sending')} className="text-xs px-2.5 py-1 border border-hairline text-body hover:bg-surface-soft rounded-md transition-colors">Resume</button>
              )}
              <button onClick={() => deleteCampaign(c.id)} className="text-xs px-2.5 py-1 text-danger hover:bg-[#fdf0f0] rounded-md transition-colors">Delete</button>
            </div>
          </div>
        ))}
        {!campaigns.length && <p className="text-muted-soft text-sm py-10 text-center">No campaigns yet. Create one above.</p>}
      </div>
    </div>
  )
}

const input = 'w-full px-3 py-2.5 bg-canvas border border-hairline rounded-lg text-sm text-ink placeholder:text-muted-soft focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors'

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-muted">{label}{required && ' *'}</label>
      {children}
    </div>
  )
}
