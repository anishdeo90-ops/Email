import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas">
      <div className="text-center space-y-4 max-w-sm">
        <p className="text-4xl text-muted">✦</p>
        <h2 className="text-xl font-display tracking-tight text-ink">Page not found</h2>
        <p className="text-sm text-muted">The page you are looking for does not exist.</p>
        <Link
          href="/dashboard"
          className="inline-block px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors"
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  )
}
