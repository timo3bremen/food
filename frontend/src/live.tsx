import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, eventsUrl, type ChangeEvent } from './api'
import { useAuth } from './auth'

/**
 * Live-Updates: Eine EventSource-Verbindung zu /api/events für die ganze App.
 * Seiten melden sich mit useLiveEvents an und laden ihre Daten neu, wenn ein passendes
 * Event kommt. Nach einer Unterbrechung (Funkloch, Handy im Standby) bekommen alle Seiten
 * `null`, weil Events in der Zwischenzeit verloren gegangen sein können.
 */

export type LiveStatus = 'connecting' | 'live' | 'offline'

/** null = Verbindung wiederhergestellt, alles neu laden. */
type Listener = (event: ChangeEvent | null) => void

const listeners = new Set<Listener>()

function emit(event: ChangeEvent | null) {
  listeners.forEach((l) => l(event))
}

const RETRY_MS = 3000

const LiveStatusContext = createContext<LiveStatus>('connecting')

export function LiveProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [status, setStatus] = useState<LiveStatus>('connecting')

  useEffect(() => {
    if (!user) return

    let source: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    let wasConnected = false

    function connect() {
      if (stopped) return
      setStatus('connecting')
      source = new EventSource(eventsUrl())
      source.addEventListener('hello', () => {
        setStatus('live')
        if (wasConnected) emit(null)
        wasConnected = true
      })
      source.addEventListener('change', (e) => {
        try {
          emit(JSON.parse((e as MessageEvent<string>).data) as ChangeEvent)
        } catch {
          // kaputtes Event ignorieren
        }
      })
      source.onerror = () => {
        source?.close()
        source = null
        setStatus('offline')
        wasConnected = true
        scheduleRetry()
      }
    }

    /** Vor dem erneuten Verbinden prüfen, ob der Login noch gilt (sonst endlose Versuche). */
    function scheduleRetry() {
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => {
        api.me().then(connect, (err: ApiError) => {
          // 401: api.ts meldet ab, dieser Effekt wird dann beendet.
          if (err.status !== 401) scheduleRetry()
        })
      }, RETRY_MS)
    }

    /** Handy wieder aktiv: nicht auf den Timer warten. */
    function onVisible() {
      if (document.visibilityState === 'visible' && !source && !stopped) {
        clearTimeout(retryTimer)
        connect()
      }
    }

    connect()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    return () => {
      stopped = true
      clearTimeout(retryTimer)
      source?.close()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
    }
  }, [user])

  return <LiveStatusContext.Provider value={status}>{children}</LiveStatusContext.Provider>
}

export function useLiveStatus(): LiveStatus {
  return useContext(LiveStatusContext)
}

/** Ruft handler bei jedem Live-Event auf (null = nach Verbindungsabbruch alles neu laden). */
export function useLiveEvents(handler: Listener) {
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    const listener: Listener = (e) => ref.current(e)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])
}
