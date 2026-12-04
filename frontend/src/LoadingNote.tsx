import { useEffect, useState } from 'react'

// How long a request takes before the note says why it may be slow.
const SLOW_MS = 3000

// A spinner and `label` for a request still in flight. If it takes longer
// than a few seconds, the note says it's still waiting, so a slow server or
// connection doesn't read as a hung or empty page.
export function LoadingNote({ label = 'Loading…' }: { label?: string }) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="loading-note" role="status">
      <span className="loading-note-label">
        <span className="spinner" aria-hidden="true" />
        {label}
      </span>
      {slow && (
        <span className="loading-note-slow">
          This is taking longer than usual. The server may be starting up, or
          the connection may be slow.
        </span>
      )}
    </div>
  )
}
