import { useState } from 'react'
import { stripBullet } from '../ingredients'

/** Schritte: getrennt durch Leerzeilen, sonst eine Zeile pro Schritt. Aufzählungszeichen ("- ") fallen weg. */
function splitSteps(instructions: string): string[] {
  const separator = /\n\s*\n/.test(instructions) ? /\n\s*\n/ : /\n/
  return instructions
    .split(separator)
    .map(stripBullet)
    .filter(Boolean)
}

/** Abgehakte Schritte gelten nur für diesen Kochvorgang: nach 12 Stunden fängt man wieder von vorn an. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000

interface Saved {
  /** Zubereitungstext, zu dem die Häkchen gehören. Ändert sich das Rezept, verfallen sie. */
  instructions: string
  done: number[]
  savedAt: number
}

const storageKey = (recipeId: number) => `food.steps.${recipeId}`

function load(recipeId: number, instructions: string): Set<number> {
  try {
    const raw = localStorage.getItem(storageKey(recipeId))
    const saved = raw ? (JSON.parse(raw) as Saved) : null
    if (saved && saved.instructions === instructions && Date.now() - saved.savedAt < MAX_AGE_MS) {
      return new Set(saved.done)
    }
  } catch {
    // kaputter Eintrag: ignorieren
  }
  return new Set()
}

function save(recipeId: number, instructions: string, done: Set<number>) {
  try {
    if (done.size === 0) localStorage.removeItem(storageKey(recipeId))
    else localStorage.setItem(storageKey(recipeId), JSON.stringify({ instructions, done: [...done], savedAt: Date.now() }))
  } catch {
    // Speicher gesperrt: Häkchen gelten dann nur bis zum Neuladen
  }
}

interface Props {
  recipeId: number
  instructions: string
}

/**
 * Zubereitung zum Abhaken beim Kochen. Die Häkchen werden nur auf diesem Gerät gemerkt
 * (überstehen Neuladen und gesperrtes Handy), nicht für andere.
 */
export function RecipeSteps({ recipeId, instructions }: Props) {
  const [state, setState] = useState(() => ({ instructions, done: load(recipeId, instructions) }))
  // Hat jemand die Zubereitung geändert, passen die alten Häkchen nicht mehr.
  const done = state.instructions === instructions ? state.done : new Set<number>()
  const steps = splitSteps(instructions)

  function update(next: Set<number>) {
    setState({ instructions, done: next })
    save(recipeId, instructions, next)
  }

  function toggle(i: number) {
    const next = new Set(done)
    if (next.has(i)) next.delete(i)
    else next.add(i)
    update(next)
  }

  return (
    <section className="section">
      <div className="section__header">
        <h2>Zubereitung</h2>
        {done.size > 0 && (
          <span className="muted steps__progress">
            {done.size} von {steps.length} erledigt ·{' '}
            <button type="button" className="link-button" onClick={() => update(new Set())}>
              Zurücksetzen
            </button>
          </span>
        )}
      </div>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={i}>
            <button type="button" className="step" aria-pressed={done.has(i)} onClick={() => toggle(i)}
              title={done.has(i) ? 'Als offen markieren' : 'Abhaken'}>
              <span className="step__check" aria-hidden="true">
                {done.has(i) ? '✓' : i + 1}
              </span>
              <span className="step__text">{s}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
