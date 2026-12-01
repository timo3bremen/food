/**
 * Nicht gespeicherte Eingaben im Rezept-Formular. Liegen im localStorage, damit nichts verloren geht,
 * wenn man versehentlich wegnavigiert, die Seite neu lädt oder das Handy den Tab beendet.
 */

export interface RecipeDraft<T> {
  form: T
  savedAt: string
}

const key = (id: number | null) => `food.recipeDraft.${id ?? 'new'}`

export function loadDraft<T>(id: number | null): RecipeDraft<T> | null {
  try {
    const raw = localStorage.getItem(key(id))
    return raw ? (JSON.parse(raw) as RecipeDraft<T>) : null
  } catch {
    return null
  }
}

export function saveDraft<T>(id: number | null, form: T) {
  try {
    localStorage.setItem(key(id), JSON.stringify({ form, savedAt: new Date().toISOString() }))
  } catch {
    // Speicher voll oder gesperrt (privater Modus): dann eben ohne Entwurf
  }
}

export function clearDraft(id: number | null) {
  localStorage.removeItem(key(id))
}

export function hasDraft(id: number | null): boolean {
  return localStorage.getItem(key(id)) != null
}
