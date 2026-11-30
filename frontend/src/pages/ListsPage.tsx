import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { useLiveEvents } from '../live'
import { useLoad } from '../useLoad'

export function ListsPage() {
  const navigate = useNavigate()
  const { data: lists, error, reload } = useLoad(api.lists)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useLiveEvents((e) => {
    if (!e || e.topic === 'list') reload()
  })

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setCreateError(null)
    try {
      const list = await api.createList(name.trim())
      navigate(`/lists/${list.id}`)
    } catch (err) {
      setCreateError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Einkaufslisten</h1>
      </header>

      {error && <p className="error">{error}</p>}
      {!lists && !error && <p className="muted">Lädt …</p>}
      {lists?.length === 0 && <p className="muted">Noch keine Liste. Leg unten die erste an.</p>}

      {lists && lists.length > 0 && (
        <ul className="cards">
          {lists.map((l) => (
            <li key={l.id}>
              <Link to={`/lists/${l.id}`} className="card">
                <span className="card__title">{l.name}</span>
                <span className={l.openCount > 0 ? 'badge' : 'muted'}>
                  {l.openCount > 0 ? `${l.openCount} offen` : l.totalCount > 0 ? 'alles erledigt' : 'leer'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form className="inline-form section" onSubmit={create}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Neue Liste, z. B. Wocheneinkauf"
          aria-label="Name der neuen Liste"
          maxLength={200}
        />
        <button type="submit" className="button button--primary" disabled={busy || !name.trim()}>
          Anlegen
        </button>
      </form>
      {createError && <p className="error">{createError}</p>}
    </>
  )
}
