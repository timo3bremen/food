import { useEffect, useState, type FormEvent } from 'react'
import { api, type ListSummary, type Recipe, type RecipeSummary } from '../api'
import { countText, selection } from '../ingredients'
import { IngredientPicker } from './IngredientPicker'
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
  /** Vollständiges Rezept (mit Zutaten), nur beim Aufruf von der Liste aus. */
  const [detail, setDetail] = useState<Recipe | null>(null)
  /** Abgewählte Zutaten (Positionen im Rezept). */
  const [excluded, setExcluded] = useState<Set<number>>(new Set())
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

  // Aufruf von der Liste aus: Zutaten des gewählten Rezepts laden, damit man einzelne auswählen kann.
  // (Vom Rezept aus ist die Auswahl schon auf der Rezeptseite getroffen.)
  useEffect(() => {
    if (recipeId != null || selectedRecipe == null) return
    let current = true
    api.recipe(selectedRecipe).then(
      (r) => {
        if (!current) return
        setDetail(r)
        setExcluded(new Set())
      },
      (e: Error) => current && setError(e.message),
    )
    return () => {
      current = false
    }
  }, [recipeId, selectedRecipe])

  const recipe = recipes?.find((r) => r.id === selectedRecipe)
  const shownDetail = detail?.id === selectedRecipe ? detail : null
  const n = Number(portions)
  const chosenServings = portions && n > 0 ? Math.round(n) : null
  const factor = shownDetail?.servings && chosenServings ? chosenServings / shownDetail.servings : 1
  const selectedCount = shownDetail ? shownDetail.ingredients.length - excluded.size : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (selectedList == null || selectedRecipe == null) return
    setBusy(true)
    setError(null)
    try {
      const chosen = recipeId != null ? (ingredients ?? null) : shownDetail ? selection(shownDetail.ingredients, excluded) : null
      await api.addRecipeToList(selectedList, selectedRecipe, chosenServings, chosen)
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
        {shownDetail && shownDetail.ingredients.length > 0 && (
          <div className="field">
            <span>Zutaten</span>
            <IngredientPicker ingredients={shownDetail.ingredients} factor={factor} excluded={excluded}
              onChange={setExcluded} />
          </div>
        )}
        {shownDetail?.ingredients.length === 0 && <p className="muted">Das Rezept hat keine Zutaten.</p>}
        {error && <p className="error">{error}</p>}
        <div className="form__actions">
          <button type="button" className="button" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={busy || selectedList == null || selectedRecipe == null || selectedCount === 0}
          >
            {selectedCount == null || selectedCount === shownDetail?.ingredients.length
              ? 'Hinzufügen'
              : `${countText(selectedCount)} hinzufügen`}
          </button>
        </div>
      </form>
    </Modal>
  )
}
