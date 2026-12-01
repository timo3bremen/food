import type { Ingredient } from './api'

/**
 * Zutaten werden im Formular als Text eingegeben, eine pro Zeile ("500 g Hackfleisch",
 * "2 Zwiebeln", "1/2 TL Salz", "Pfeffer") und hier in Menge, Einheit und Name zerlegt.
 */

const UNITS = [
  'g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l',
  'EL', 'TL', 'Msp', 'Msp.', 'Prise', 'Prisen', 'Tasse', 'Tassen', 'Becher',
  'Stk', 'Stk.', 'Stück', 'Dose', 'Dosen', 'Pck', 'Pck.', 'Päckchen', 'Packung', 'Packungen',
  'Bund', 'Zehe', 'Zehen', 'Scheibe', 'Scheiben', 'Glas', 'Gläser', 'Flasche', 'Flaschen',
  'Handvoll', 'Würfel', 'Blatt', 'Blätter', 'Zweig', 'Zweige', 'Stange', 'Stangen', 'Tropfen',
]

const UNIT_LOOKUP = new Map(UNITS.map((u) => [u.toLowerCase(), u]))

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

/** Eine Zahl: "2", "1,5", "1.5", "1/2", "½", "1 ½" */
const NUMBER = String.raw`\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔])?|\d+\s*\/\s*\d+|[½¼¾⅓⅔]`

/** Trenner bei Spannen: "1,5 - 2", "1,5–2", "2 bis 3" */
const RANGE = String.raw`\s*[-–—]\s*|\s+bis\s+`

/**
 * Menge am Zeilenanfang mit Leerzeichen danach, optional als Spanne:
 * "2 ", "1,5 ", "1/2 ", "1 ½ ", "1,5 - 2 ", "2–3 " ("7up" bleibt ein Name).
 */
const AMOUNT = new RegExp(String.raw`^(${NUMBER})(?:(?:${RANGE})(${NUMBER}))?\s+`)

/** Zahl direkt mit Einheit: "500g Mehl", "1,5l Milch", "1-2EL Öl" */
const AMOUNT_WITH_UNIT = /^(\d+(?:[.,]\d+)?)(?:\s*[-–—]\s*(\d+(?:[.,]\d+)?))?([a-zA-ZäöüÄÖÜ.]+)\s+(.+)$/

/**
 * Aufzählungszeichen am Zeilenanfang ("- ", ". ", "• ", "* ", "– "), auch mehrere hintereinander.
 * Ein Punkt direkt vor einer Ziffer bleibt stehen (".5 l").
 */
const BULLET = /^(?:(?:[-–—*•·▪◦‣>]|\.(?!\d))\s*)+/

/** Text ohne Aufzählungszeichen am Anfang. */
export function stripBullet(text: string): string {
  return text.trim().replace(BULLET, '').trim()
}

/** Obergrenze nur bei echter Spanne behalten ("2–3"; "2–2" und "3–2" werden zu einer einfachen Menge). */
function rangeMax(amount: number | null, max: number | null): number | null {
  return amount != null && max != null && max > amount ? max : null
}

function parseAmount(text: string): number | null {
  const t = text.replace(/\s/g, '')
  const frac = t.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2])
  const last = t.slice(-1)
  if (last in FRACTIONS) {
    const whole = t.length > 1 ? Number(t.slice(0, -1).replace(',', '.')) : 0
    return whole + FRACTIONS[last]
  }
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function parseIngredient(line: string): Ingredient | null {
  let rest = stripBullet(line)
  if (!rest) return null
  const original = rest

  const glued = rest.match(AMOUNT_WITH_UNIT)
  if (glued && UNIT_LOOKUP.has(glued[3].toLowerCase())) {
    const amount = parseAmount(glued[1])
    return {
      name: glued[4].trim(),
      amount,
      amountMax: rangeMax(amount, glued[2] ? parseAmount(glued[2]) : null),
      unit: UNIT_LOOKUP.get(glued[3].toLowerCase())!,
    }
  }

  let amount: number | null = null
  let amountMax: number | null = null
  const a = rest.match(AMOUNT)
  if (a) {
    amount = parseAmount(a[1])
    amountMax = rangeMax(amount, a[2] ? parseAmount(a[2]) : null)
    rest = rest.slice(a[0].length)
  }

  let unit: string | null = null
  const u = rest.match(/^(\S+)\s+(.+)$/)
  if (u && UNIT_LOOKUP.has(u[1].toLowerCase())) {
    unit = UNIT_LOOKUP.get(u[1].toLowerCase())!
    rest = u[2]
  }

  const name = rest.trim()
  if (!name) {
    // Nur "500 g" ohne Namen: als Name übernehmen statt zu verwerfen.
    return { name: original, amount: null, amountMax: null, unit: null }
  }
  return { name, amount, amountMax, unit }
}

export function parseIngredients(text: string): Ingredient[] {
  return text
    .split('\n')
    .map(parseIngredient)
    .filter((i): i is Ingredient => i !== null)
}

export function formatAmount(amount: number): string {
  return amount.toLocaleString('de-DE', { maximumFractionDigits: 2 })
}

/** "500 g", "1,5–2 EL", "2", "" */
export function formatQuantity(i: Ingredient, factor = 1): string {
  const parts: string[] = []
  if (i.amount != null) {
    const min = formatAmount(i.amount * factor)
    const max = i.amountMax != null ? formatAmount(i.amountMax * factor) : min
    parts.push(max === min ? min : `${min}–${max}`)
  }
  if (i.unit) parts.push(i.unit)
  return parts.join(' ')
}

export const countText = (n: number) => `${n} ${n === 1 ? 'Zutat' : 'Zutaten'}`

/** Positionen der ausgewählten Zutaten (alle außer den abgewählten); null, wenn alle ausgewählt sind. */
export function selection(ingredients: Ingredient[], excluded: Set<number>): number[] | null {
  const selected = ingredients.map((_, i) => i).filter((i) => !excluded.has(i))
  return selected.length === ingredients.length ? null : selected
}

export function formatIngredient(i: Ingredient): string {
  const q = formatQuantity(i)
  return q ? `${q} ${i.name}` : i.name
}
