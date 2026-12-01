import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { useLiveEvents } from '../live'
import { hasDraft } from '../recipeDraft'
import { useLoad } from '../useLoad'

export function RecipesPage() {
  const { data: recipes, error, reload } = useLoad(api.recipes)
  const [query, setQuery] = useState('')

  useLiveEvents((e) => {
    if (!e || e.topic === 'recipe') reload()
  })

  const q = query.trim().toLowerCase()
  const shown = recipes?.filter((r) => !q || r.name.toLowerCase().includes(q))

  return (
    <>
      <header className="page-header">
        <h1>Rezepte</h1>
        <Link to="/recipes/new" className="button button--primary">
          + Neues Rezept
        </Link>
      </header>

      {hasDraft(null) && (
        <p className="notice">
          Du hast ein angefangenes Rezept. <Link to="/recipes/new">Weiter bearbeiten</Link>
        </p>
      )}

      {recipes && recipes.length > 0 && (
        <input
          type="search"
          className="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Suchen …"
          aria-label="Rezepte durchsuchen"
        />
      )}

      {error && <p className="error">{error}</p>}
      {!recipes && !error && <p className="muted">Lädt …</p>}
      {recipes?.length === 0 && <p className="muted">Noch keine Rezepte.</p>}
      {shown && recipes && recipes.length > 0 && shown.length === 0 && <p className="muted">Nichts gefunden.</p>}

      {shown && shown.length > 0 && (
        <ul className="cards">
          {shown.map((r) => (
            <li key={r.id}>
              <Link to={`/recipes/${r.id}`} className="card">
                <span className="card__title">{r.name}</span>
                <span className="muted card__meta">
                  {[
                    r.servings && `${r.servings} Port.`,
                    r.prepMinutes && `${r.prepMinutes} min`,
                    `${r.ingredientCount} Zutaten`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
