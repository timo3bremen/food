import type { Ingredient } from '../api'
import { formatQuantity } from '../ingredients'

interface Props {
  ingredients: Ingredient[]
  /** Umrechnungsfaktor für die Mengen (andere Portionen). */
  factor: number
  /** Abgewählte Zutaten (Positionen im Rezept). */
  excluded: Set<number>
  onChange: (excluded: Set<number>) => void
}

/** Zutatenliste mit Häkchen: auswählen, was auf die Einkaufsliste soll. */
export function IngredientPicker({ ingredients, factor, excluded, onChange }: Props) {
  const allSelected = ingredients.every((_, i) => !excluded.has(i))

  function toggle(i: number) {
    const next = new Set(excluded)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    onChange(next)
  }

  return (
    <>
      <p className="muted ingredients__hint">
        Auswählen, was auf die Einkaufsliste soll.{' '}
        <button type="button" className="link-button"
          onClick={() => onChange(allSelected ? new Set(ingredients.map((_, i) => i)) : new Set())}>
          {allSelected ? 'Keine auswählen' : 'Alle auswählen'}
        </button>
      </p>
      <ul className="ingredients ingredients--selectable">
        {ingredients.map((ing, i) => (
          <li key={i}>
            <label className={excluded.has(i) ? 'ingredients__row ingredients__row--off' : 'ingredients__row'}>
              <input type="checkbox" checked={!excluded.has(i)} onChange={() => toggle(i)} />
              <span className="ingredients__qty">{formatQuantity(ing, factor)}</span>
              <span>{ing.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
