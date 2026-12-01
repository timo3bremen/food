/** Basis-URL des Backends. Lokal läuft Spring Boot auf Port 8080. */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '')

// ---------- Typen ----------

export interface ListSummary {
  id: number
  name: string
  openCount: number
  totalCount: number
  updatedAt: string
}

export interface Item {
  id: number
  name: string
  quantity: string | null
  checked: boolean
  /** Rezept, aus dem der Eintrag stammt. */
  fromRecipe: string | null
  addedBy: string | null
  checkedBy: string | null
  createdAt: string
  checkedAt: string | null
}

export interface ShoppingList {
  id: number
  name: string
  items: Item[]
  updatedAt: string
}

export interface Ingredient {
  name: string
  amount: number | null
  /** Obergrenze bei Spannen ("1,5–2 EL"), sonst null. */
  amountMax: number | null
  unit: string | null
}

export interface RecipeSummary {
  id: number
  name: string
  servings: number | null
  prepMinutes: number | null
  ingredientCount: number
  updatedAt: string
}

export interface Recipe {
  id: number
  name: string
  description: string | null
  servings: number | null
  prepMinutes: number | null
  instructions: string | null
  sourceUrl: string | null
  ingredients: Ingredient[]
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export type RecipeInput = Omit<Recipe, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>

/** Meldung des Backends über /api/events, dass sich etwas geändert hat. */
export interface ChangeEvent {
  topic: 'list' | 'recipe'
  id: number
  by: string
}

// ---------- Sitzung ----------

const TOKEN_KEY = 'food.token'
const USER_KEY = 'food.user'

let token: string | null = localStorage.getItem(TOKEN_KEY)
let onUnauthorized: () => void = () => {}

export function storedUser(): string | null {
  return token ? localStorage.getItem(USER_KEY) : null
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export function clearSession() {
  token = null
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

// ---------- HTTP ----------

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}, withAuth = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (withAuth && token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (init.body) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Server nicht erreichbar')
  }

  if (res.status === 401 && withAuth) {
    clearSession()
    onUnauthorized()
    throw new ApiError(401, 'Bitte erneut anmelden')
  }
  if (!res.ok) {
    throw new ApiError(res.status, errorMessage(res.status, res.statusText, await res.text().catch(() => '')))
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

/** Fehlermeldung aus einer Spring-Fehlerantwort ({ message, detail, error }). */
function errorMessage(status: number, statusText: string, body: string): string {
  let message = statusText || `Fehler ${status}`
  try {
    const parsed = JSON.parse(body)
    message = parsed.message || parsed.detail || parsed.error || message
  } catch {
    // keine JSON-Antwort
  }
  return message
}

const json = (body: unknown) => JSON.stringify(body)

// ---------- Endpunkte ----------

export async function health(): Promise<boolean> {
  try {
    const r = await request<{ status: string }>('/api/health', {}, false)
    return r.status === 'ok'
  } catch {
    return false
  }
}

export async function login(username: string, password: string): Promise<string> {
  const r = await request<{ token: string; username: string }>(
    '/api/auth/login',
    { method: 'POST', body: json({ username, password }) },
    false,
  )
  token = r.token
  localStorage.setItem(TOKEN_KEY, r.token)
  localStorage.setItem(USER_KEY, r.username)
  return r.username
}

export const api = {
  me: () => request<{ username: string }>('/api/auth/me'),

  lists: () => request<ListSummary[]>('/api/lists'),
  list: (id: number) => request<ShoppingList>(`/api/lists/${id}`),
  createList: (name: string) => request<ShoppingList>('/api/lists', { method: 'POST', body: json({ name }) }),
  renameList: (id: number, name: string) =>
    request<ShoppingList>(`/api/lists/${id}`, { method: 'PUT', body: json({ name }) }),
  deleteList: (id: number) => request<void>(`/api/lists/${id}`, { method: 'DELETE' }),
  clearChecked: (id: number) => request<ShoppingList>(`/api/lists/${id}/clear-checked`, { method: 'POST' }),
  /** ingredients: Positionen der gewünschten Zutaten im Rezept; null = alle. */
  addRecipeToList: (listId: number, recipeId: number, servings: number | null, ingredients: number[] | null = null) =>
    request<ShoppingList>(`/api/lists/${listId}/recipes`, {
      method: 'POST',
      body: json({ recipeId, servings, ingredients }),
    }),

  addItem: (listId: number, name: string, quantity: string | null) =>
    request<Item>(`/api/lists/${listId}/items`, { method: 'POST', body: json({ name, quantity }) }),
  /** Nur gesetzte Felder werden geändert; quantity '' löscht die Menge. */
  updateItem: (id: number, patch: { name?: string; quantity?: string; checked?: boolean }) =>
    request<Item>(`/api/items/${id}`, { method: 'PATCH', body: json(patch) }),
  deleteItem: (id: number) => request<void>(`/api/items/${id}`, { method: 'DELETE' }),

  recipes: () => request<RecipeSummary[]>('/api/recipes'),
  recipe: (id: number) => request<Recipe>(`/api/recipes/${id}`),
  createRecipe: (input: RecipeInput) => request<Recipe>('/api/recipes', { method: 'POST', body: json(input) }),
  updateRecipe: (id: number, input: RecipeInput) =>
    request<Recipe>(`/api/recipes/${id}`, { method: 'PUT', body: json(input) }),
  deleteRecipe: (id: number) => request<void>(`/api/recipes/${id}`, { method: 'DELETE' }),
}

/** Adresse des Live-Streams. EventSource kann keine Header senden, daher das Token in der URL. */
export function eventsUrl() {
  return `${API_URL}/api/events?access_token=${encodeURIComponent(token ?? '')}`
}
