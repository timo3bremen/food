import { useEffect, useState } from 'react'
import { API_URL, health } from './api'
import { useLiveStatus, type LiveStatus } from './live'

type Health = 'checking' | 'ok' | 'down'

const HEALTH_LABELS: Record<Health, string> = {
  checking: 'Backend wird geprüft …',
  ok: 'Backend erreichbar',
  down: 'Backend nicht erreichbar',
}

/** Vor dem Login: Ist das Backend erreichbar? */
export function BackendStatus() {
  const [status, setStatus] = useState<Health>('checking')

  useEffect(() => {
    health().then((ok) => setStatus(ok ? 'ok' : 'down'))
  }, [])

  return (
    <p className={`status status--${status}`} title={API_URL}>
      <span className="status__dot" aria-hidden="true" />
      {HEALTH_LABELS[status]}
    </p>
  )
}

const LIVE_LABELS: Record<LiveStatus, string> = {
  connecting: 'Verbinde …',
  live: 'Live',
  offline: 'Offline',
}

const LIVE_CLASS: Record<LiveStatus, Health> = { connecting: 'checking', live: 'ok', offline: 'down' }

/** Nach dem Login: Kommen Änderungen der anderen live an? */
export function LiveIndicator() {
  const status = useLiveStatus()
  return (
    <span
      className={`status status--${LIVE_CLASS[status]}`}
      title={status === 'live' ? 'Änderungen erscheinen sofort' : 'Keine Live-Verbindung, wird neu versucht'}
    >
      <span className="status__dot" aria-hidden="true" />
      {LIVE_LABELS[status]}
    </span>
  )
}
