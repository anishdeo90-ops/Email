'use client'
import { useEffect } from 'react'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])

  return (
    <html lang="en">
      <body style={{ background: '#faf9f5', color: '#141413', fontFamily: 'sans-serif', display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', margin: 0 }}>
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <p style={{ fontSize: 40, color: '#cc785c', marginBottom: 12 }}>✦</p>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>Application error</h2>
          <p style={{ fontSize: 14, color: '#6c6a64', marginBottom: 20 }}>{error.message || 'A critical error occurred.'}</p>
          <button
            onClick={reset}
            style={{ padding: '8px 20px', background: '#cc785c', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, cursor: 'pointer' }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
