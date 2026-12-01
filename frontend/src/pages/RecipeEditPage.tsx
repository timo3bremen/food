import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type Recipe } from '../api'
import { useAuth } from '../auth'
import { formatIngredient, parseIngredients } from '../ingredients'
import { useLiveEvents } from '../live'
import { clearDraft, loadDraft, saveDraft } from '../recipeDraft'

interface FormState {
  name: string
  description: string
  servings: string
  prepMinutes: string
  ingredients: string
  instructions: string
  sourceUrl: string
}

const EMPTY: FormState = {
  name: '',
  description: '',
  servings: '',
  prepMinutes: '',
  ingredients: '',
  instructions: '',
  sourceUrl: '',
}

function toForm(r: Recipe): FormState {
  return {
    name: r.name,
    description: r.description ?? '',
    servings: r.servings?.toString() ?? '',
    prepMinutes: r.prepMinutes?.toString() ?? '',
    ingredients: r.ingredients.map(formatIngredient).join('\n'),
    instructions: r.instructions ?? '',
    sourceUrl: r.sourceUrl ?? '',
  }
}

const sameForm = (a: FormState, b: FormState) => JSON.stringify(a) === JSON.stringify(b)

function toNumber(s: string): number | null {
  const n = Number(s)
  return s.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

/** Neues Rezept (/recipes/new) oder Rezept bearbeiten (/recipes/:id/edit). */
export function RecipeEditPage() {
  const params = useParams()
  const id = params.id ? Number(params.id) : null
  // Eigener Zustand je Rezept, auch wenn React Router die Komponente zwischen den Routen wiederverwendet.
  return <RecipeEditForm key={id ?? 'new'} id={id} />
}

function RecipeEditForm({ id }: { id: number | null }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  /** Stand vom Server (bzw. leer bei neuem Rezept), um Änderungen zu erkennen. */
  const [original, setOriginal] = useState<FormState | null>(id == null ? EMPTY : null)
  const [form, setForm] = useState<FormState | null>(() => (id == null ? (loadDraft<FormState>(null)?.form ?? EMPTY) : null))
  /** Zeitpunkt des wiederhergestellten Entwurfs. */
  const [restoredAt, setRestoredAt] = useState<string | null>(() => (id == null ? (loadDraft(null)?.savedAt ?? null) : null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [changedBy, setChangedBy] = useState<string | null>(null)

  useEffect(() => {
    if (id == null) return
    api.recipe(id).then(
      (r) => {
        const server = toForm(r)
        const draft = loadDraft<FormState>(id)
        setOriginal(server)
        if (draft && !sameForm(draft.form, server)) {
          setForm(draft.form)
          setRestoredAt(draft.savedAt)
        } else {
          setForm(server)
        }
      },
      (e: Error) => setError(e.message),
    )
  }, [id])

  const dirty = form != null && original != null && !sameForm(form, original)

  // Jede Eingabe sofort als Entwurf sichern: versehentliches Wegklicken, Neuladen oder ein vom Handy
  // beendeter Tab kosten so keine Arbeit. Beim nächsten Öffnen wird der Entwurf wiederhergestellt.
  useEffect(() => {
    if (!form || !original) return
    if (dirty) saveDraft(id, form)
    else clearDraft(id)
  }, [form, original, dirty, id])

  function discardDraft() {
    clearDraft(id)
    setForm(original)
    setRestoredAt(null)
  }

  function cancel() {
    if (dirty && !window.confirm('Änderungen verwerfen?')) return
    clearDraft(id)
    navigate(back)
  }

  // Nicht automatisch neu laden (würde die Eingaben überschreiben), nur Bescheid geben.
  useLiveEvents((e) => {
    if (e && e.topic === 'recipe' && e.id === id && e.by !== user) setChangedBy(e.by)
  })

  const set = (key: keyof FormState) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [key]: e.target.value } : f))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    setBusy(true)
    setError(null)
    const input = {
      name: form.name.trim(),
      description: form.description,
      servings: toNumber(form.servings) || null,
      prepMinutes: toNumber(form.prepMinutes),
      ingredients: parseIngredients(form.ingredients),
      instructions: form.instructions,
      sourceUrl: form.sourceUrl,
    }
    try {
      const saved = id == null ? await api.createRecipe(input) : await api.updateRecipe(id, input)
      clearDraft(id)
      navigate(`/recipes/${saved.id}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const back = id == null ? '/recipes' : `/recipes/${id}`

  if (!form) {
    return error ? <p className="error">{error}</p> : <p className="muted">Lädt …</p>
  }

  return (
    <>
      <Link to={back} className="back-link">
        ← Zurück
      </Link>
      <h1 className="page-title">{id == null ? 'Neues Rezept' : 'Rezept bearbeiten'}</h1>

      {restoredAt && dirty && (
        <p className="notice">
          Nicht gespeicherte Änderungen vom {new Date(restoredAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}{' '}
          wiederhergestellt.{' '}
          <button type="button" className="link-button" onClick={discardDraft}>
            Verwerfen
          </button>
        </p>
      )}

      {changedBy && (
        <p className="notice">
          {changedBy} hat dieses Rezept gerade geändert. Wenn du speicherst, überschreibst du die Änderung.
        </p>
      )}

      <form className="form recipe-form" onSubmit={submit}>
        <label className="field">
          <span>Name</span>
          <input value={form.name} onChange={set('name')} required maxLength={200} autoFocus={id == null} />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Portionen</span>
            <input type="number" min={1} max={1000} inputMode="numeric" value={form.servings} onChange={set('servings')} />
          </label>
          <label className="field">
            <span>Zeit (Minuten)</span>
            <input type="number" min={0} inputMode="numeric" value={form.prepMinutes} onChange={set('prepMinutes')} />
          </label>
        </div>

        <label className="field">
          <span>Kurzbeschreibung</span>
          <textarea rows={2} value={form.description} onChange={set('description')} maxLength={10000} />
        </label>

        <label className="field">
          <span>Zutaten – eine pro Zeile, z. B. „500 g Hackfleisch“, „2 Zwiebeln“, „Salz“</span>
          <textarea rows={8} value={form.ingredients} onChange={set('ingredients')} />
        </label>

        <label className="field">
          <span>Zubereitung – Schritte durch Leerzeilen trennen</span>
          <textarea rows={10} value={form.instructions} onChange={set('instructions')} maxLength={50000} />
        </label>

        <label className="field">
          <span>Quelle (Link oder Buch, optional)</span>
          <input value={form.sourceUrl} onChange={set('sourceUrl')} maxLength={1000} />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="form__actions">
          <button type="button" className="button" onClick={cancel}>
            Abbrechen
          </button>
          <button type="submit" className="button button--primary" disabled={busy || !form.name.trim()}>
            {busy ? 'Speichern …' : 'Speichern'}
          </button>
        </div>
      </form>
    </>
  )
}
