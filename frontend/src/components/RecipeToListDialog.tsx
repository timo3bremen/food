import { useEffect, useState, type FormEvent } from 'react'
import { api, type ListSummary, type RecipeSummary } from '../api'
import { Modal } from './Modal'

interface Props {
  /** Vorauswahl: Aufruf von einer Liste aus. */
  listId?: number
  /** Vorauswahl: Aufruf von einem Rezept aus. */
  recipeId?: number
  /** Vorauswahl Portionen (z. B. die im Rezept gerade eingestellten). */
  servings?: number | null
  /** Nur diese Zutaten (Positionen im Rezept); fehlt = alle. */
  ingredients?: number[] | null
  onClose: () => void
  onDone: (listId: number) => void
}

/** Zutaten eines Rezepts auf eine Einkaufsliste setzen. */
export function RecipeToListDialog({ listId, recipeId, servings, ingredients, onClose, onDone }: Props) {
  const [lists, setLists] = useState<ListSummary[] | null>(null)
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null)
  const [selectedList, setSelectedList] = useState<number | null>(listId ?? null)
  const [selectedRecipe, setSelectedRecipe] = useState<number | null>(recipeId ?? null)
  const [portions, setPortions] = useState(servings ? String(servings) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.lists().then((l) => {
      setLists(l)
      setSelectedList((cur) => cur ?? l[0]?.id ?? null)
    }, (e: Error) => setError(e.message))
    api.recipes().then((r) => {
      setRecipes(r)
      setSelectedRecipe((cur) => cur ?? r[0]?.id ?? null)
    }, (e: Error) => setError(e.message))
  }, [])

  const recipe = recipes?.find((r) => r.id === selectedRecipe)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (selectedList == null || selectedRecipe == null) return
    setBusy(true)
    setError(null)
    try {
      const n = Number(portions)
      await api.addRecipeToList(selectedList, selectedRecipe, portions && n > 0 ? Math.round(n) : null,
        selectedRecipe === recipeId ? (ingredients ?? null) : null)
      onDone(selectedList)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Zutaten auf die Einkaufsliste" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {recipeId == null && (
          <label className="field">
            <span>Rezept</span>
            <select
              value={selectedRecipe ?? ''}
              onChange={(e) => setSelectedRecipe(Number(e.target.value))}
              disabled={!recipes?.length}
            >
              {recipes?.length === 0 && <option value="">Noch keine Rezepte</option>}
              {recipes?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {listId == null && (
          <label className="field">
            <span>Einkaufsliste</span>
            <select
              value={selectedList ?? ''}
              onChange={(e) => setSelectedList(Number(e.target.value))}
              disabled={!lists?.length}
            >
              {lists?.length === 0 && <option value="">Noch keine Liste angelegt</option>}
              {lists?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {(recipe?.servings ?? servings) != null && (
          <label className="field">
            <span>Portionen (Rezept: {recipe?.servings ?? servings})</span>
            <input type="number" min={1} max={1000} inputMode="numeric" value={portions}
              placeholder={String(recipe?.servings ?? servings ?? '')}
              onChange={(e) => setPortions(e.target.value)} />
          </label>
        )}
        {error && <p className="error">{error}</p>}
        <div className="form__actions">
          <button type="button" className="button" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={busy || selectedList == null || selectedRecipe == null}
          >
            Hinzufügen
          </button>
        </div>
      </form>
    </Modal>
  )
}
