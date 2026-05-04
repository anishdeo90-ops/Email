import Link from 'next/link'
import LogoutButton from './LogoutButton'

const NAV = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/campaigns', label: 'Campaigns' },
  { href: '/dashboard/inboxes', label: 'Inboxes' },
  { href: '/dashboard/queue', label: 'Queue' },
  { href: '/dashboard/suppressions', label: 'Suppressions' },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <header className="bg-canvas border-b border-hairline px-6 h-16 flex items-center gap-6">
        <span className="font-display text-xl tracking-tight text-primary font-medium">EmailSender</span>
        <nav className="flex gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted hover:text-ink transition-colors px-3 py-1.5 rounded-lg hover:bg-surface-soft"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          <LogoutButton />
        </div>
      </header>
      <main className="flex-1 px-6 py-8">{children}</main>
    </div>
  )
}
