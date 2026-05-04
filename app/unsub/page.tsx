import { Suspense } from 'react'

function UnsubContent({ searchParams }: { searchParams: { success?: string; error?: string; email?: string } }) {
  if (searchParams.success) {
    return (
      <div className="text-center space-y-3">
        <div className="text-3xl text-success">✓</div>
        <h1 className="text-xl font-display tracking-tight text-ink">Unsubscribed</h1>
        <p className="text-body text-sm">
          {searchParams.email
            ? `${decodeURIComponent(searchParams.email)} has been removed from our mailing list.`
            : 'You have been removed from our mailing list.'}
        </p>
        <p className="text-sm text-muted">You will not receive further emails from us.</p>
      </div>
    )
  }

  return (
    <div className="text-center space-y-3">
      <div className="text-3xl text-muted">✗</div>
      <h1 className="text-xl font-display tracking-tight text-ink">Link Invalid</h1>
      <p className="text-body text-sm">
        This unsubscribe link is invalid or has expired. Please reply to the email to unsubscribe manually.
      </p>
    </div>
  )
}

export default function UnsubPage({ searchParams }: { searchParams: { success?: string; error?: string; email?: string } }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas">
      <div className="bg-surface-card border border-hairline p-8 rounded-xl max-w-sm w-full">
        <Suspense>
          <UnsubContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  )
}
