import { useCallback, useEffect, useRef, useState } from 'react'

interface Loaded<T> {
  data: T | null
  error: string | null
  /** Lädt neu, ohne die alten Daten vorher zu verwerfen (kein Flackern bei Live-Updates). */
  reload: () => void
  /** Lokale Änderung (optimistisch). Laufende Ladevorgänge überschreiben sie nicht mehr. */
  setData: (update: (prev: T | null) => T | null) => void
}

interface State<T> {
  key: unknown
  data: T | null
  error: string | null
}

/**
 * Lädt Daten beim Anzeigen und erneut, wenn sich `key` ändert (z. B. die ID aus der URL).
 * Daten zu einem alten key werden nicht angezeigt, veraltete Antworten verworfen.
 */
export function useLoad<T>(load: () => Promise<T>, key: unknown = null): Loaded<T> {
  const [state, setState] = useState<State<T>>({ key, data: null, error: null })
  const counter = useRef(0)
  const loadRef = useRef(load)
  const keyRef = useRef(key)

  useEffect(() => {
    loadRef.current = load
    keyRef.current = key
  })

  const reload = useCallback(() => {
    const call = ++counter.current
    const forKey = keyRef.current
    loadRef.current().then(
      (data) => {
        if (call === counter.current) setState({ key: forKey, data, error: null })
      },
      (err: Error) => {
        if (call === counter.current) setState((s) => ({ key: forKey, data: s.key === forKey ? s.data : null, error: err.message }))
      },
    )
  }, [])

  useEffect(() => {
    reload()
  }, [key, reload])

  const setData = useCallback((update: (prev: T | null) => T | null) => {
    counter.current++
    setState((s) => ({ ...s, data: update(s.data) }))
  }, [])

  const current = state.key === key
  return { data: current ? state.data : null, error: current ? state.error : null, reload, setData }
}
