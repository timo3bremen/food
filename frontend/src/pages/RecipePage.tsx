import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { RecipeToListDialog } from '../components/RecipeToListDialog'
import { formatQuantity } from '../ingredients'
import { useLiveEvents } from '../live'
import { useLoad } from '../useLoad'

/** Schritte: getrennt durch Leerzeilen, sonst eine Zeile pro Schritt. */
function steps(instructions: string): string[] {
  const separator = /\n\s*\n/.test(instructions) ? /\n\s*\n/ : /\n/
  return instructions
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function RecipePage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: recipe, error, reload } = useLoad(() => api.recipe(id), id)
  /** Vom Benutzer eingestellte Portionen; null = wie im Rezept. */
  const [servingsOverride, setServings] = useState<number | null>(null)
  const [toList, setToList] = useState(false)
  const [notice, setNotice] = useState<{ text: string; listId: number } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useLiveEvents((e) => {
    if (!e || (e.topic === 'recipe' && e.id === id)) reload()
  })

  async function remove() {
    if (!recipe || !window.confirm(`Rezept „${recipe.name}“ löschen?`)) return
    try {
      await api.deleteRecipe(id)
      navigate('/recipes')
    } catch (err) {
      setActionError((err as Error).message)
    }
  }

  if (error && !recipe) {
    return (
      <>
        <Link to="/recipes" className="back-link">
          ← Rezepte
        </Link>
        <p className="error">{error}</p>
      </>
    )
  }
  if (!recipe) return <p className="muted">Lädt …</p>

  const servings = recipe.servings ? (servingsOverride ?? recipe.servings) : null
  const factor = recipe.servings && servings ? servings / recipe.servings : 1

  return (
    <article className="recipe">
      <Link to="/recipes" className="back-link">
        ← Rezepte
      </Link>

      <header className="page-header">
        <div>
          <h1>{recipe.name}</h1>
          <p className="muted recipe__meta">
            {[recipe.prepMinutes && `${recipe.prepMinutes} min`, recipe.createdBy && `von ${recipe.createdBy}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="page-header__actions">
          <Link to={`/recipes/${id}/edit`} className="button button--small">
            Bearbeiten
          </Link>
          <button type="button" className="button button--small button--danger" onClick={remove}>
            Löschen
          </button>
        </div>
      </header>

      {recipe.description && <p className="description">{recipe.description}</p>}
      {actionError && <p className="error">{actionError}</p>}

      <section className="section">
        <div className="section__header">
          <h2>Zutaten</h2>
          {recipe.servings && servings && (
            <div className="stepper" aria-label="Portionen">
              <button type="button" className="icon-button" onClick={() => setServings(Math.max(1, servings - 1))}
                aria-label="Weniger Portionen" disabled={servings <= 1}>
                −
              </button>
              <span>{servings} Port.</span>
              <button type="button" className="icon-button" onClick={() => setServings(servings + 1)}
                aria-label="Mehr Portionen">
                +
              </button>
            </div>
          )}
        </div>
        {recipe.ingredients.length === 0 ? (
          <p className="muted">Keine Zutaten eingetragen.</p>
        ) : (
          <ul className="ingredients">
            {recipe.ingredients.map((ing, i) => (
              <li key={i}>
                <span className="ingredients__qty">{formatQuantity(ing, factor)}</span>
                <span>{ing.name}</span>
              </li>
            ))}
          </ul>
        )}
        {recipe.ingredients.length > 0 && (
          <button type="button" className="button button--primary section-action" onClick={() => setToList(true)}>
            🛒 Auf die Einkaufsliste
          </button>
        )}
        {notice && (
          <p className="notice">
            {notice.text} <Link to={`/lists/${notice.listId}`}>Zur Liste</Link>
          </p>
        )}
      </section>

      {recipe.instructions && (
        <section className="section">
          <h2>Zubereitung</h2>
          <ol className="steps">
            {steps(recipe.instructions).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </section>
      )}

      {recipe.sourceUrl && (
        <p className="section muted">
          Quelle:{' '}
          {/^https?:\/\//i.test(recipe.sourceUrl) ? (
            <a href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">
              {recipe.sourceUrl}
            </a>
          ) : (
            recipe.sourceUrl
          )}
        </p>
      )}

      {toList && (
        <RecipeToListDialog
          recipeId={id}
          servings={servings}
          onClose={() => setToList(false)}
          onDone={(listId) => {
            setToList(false)
            setNotice({ text: `${recipe.ingredients.length} Zutaten hinzugefügt.`, listId })
          }}
        />
      )}
    </article>
  )
}
