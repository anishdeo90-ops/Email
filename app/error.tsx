'use client'
import { useEffect } from 'react'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas">
      <div className="text-center space-y-4 max-w-sm">
        <p className="text-4xl text-muted">✦</p>
        <h2 className="text-xl font-display tracking-tight text-ink">Something went wrong</h2>
        <p className="text-sm text-muted">{error.message || 'An unexpected error occurred.'}</p>
        <button
          onClick={reset}
          className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  )
}
