import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type Item, type ShoppingList } from '../api'
import { RecipeToListDialog } from '../components/RecipeToListDialog'
import { formatQuantity, parseIngredient } from '../ingredients'
import { useLiveEvents } from '../live'
import { useLoad } from '../useLoad'

export function ListPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: list, error, reload, setData } = useLoad(() => api.list(id), id)
  const [actionError, setActionError] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [addingRecipe, setAddingRecipe] = useState(false)

  useLiveEvents((e) => {
    if (!e || (e.topic === 'list' && e.id === id)) reload()
  })

  /** Änderung sofort anzeigen, dann speichern. Bei Fehler den Stand vom Server holen. */
  async function optimistic(update: (l: ShoppingList) => ShoppingList, save: () => Promise<unknown>) {
    setActionError(null)
    setData((prev) => (prev ? update(prev) : prev))
    try {
      await save()
    } catch (err) {
      setActionError((err as Error).message)
      reload()
    }
  }

  const mapItem = (itemId: number, f: (i: Item) => Item) => (l: ShoppingList) => ({
    ...l,
    items: l.items.map((i) => (i.id === itemId ? f(i) : i)),
  })

  function toggle(item: Item) {
    optimistic(mapItem(item.id, (i) => ({ ...i, checked: !i.checked })), () =>
      api.updateItem(item.id, { checked: !item.checked }),
    )
  }

  function remove(item: Item) {
    optimistic(
      (l) => ({ ...l, items: l.items.filter((i) => i.id !== item.id) }),
      () => api.deleteItem(item.id),
    )
  }

  function saveEdit(item: Item, name: string, quantity: string) {
    optimistic(mapItem(item.id, (i) => ({ ...i, name, quantity: quantity || null })), () =>
      api.updateItem(item.id, { name, quantity }),
    )
  }

  function clearChecked() {
    optimistic(
      (l) => ({ ...l, items: l.items.filter((i) => !i.checked) }),
      () => api.clearChecked(id),
    )
  }

  async function deleteList() {
    if (!list || !window.confirm(`Liste „${list.name}“ mit allen Einträgen löschen?`)) return
    try {
      await api.deleteList(id)
      navigate('/lists')
    } catch (err) {
      setActionError((err as Error).message)
    }
  }

  if (error && !list) {
    return (
      <>
        <Link to="/lists" className="back-link">
          ← Listen
        </Link>
        <p className="error">{error}</p>
      </>
    )
  }
  if (!list) return <p className="muted">Lädt …</p>

  const open = list.items.filter((i) => !i.checked)
  const done = list.items.filter((i) => i.checked)

  return (
    <>
      <Link to="/lists" className="back-link">
        ← Listen
      </Link>

      <header className="page-header">
        {renaming ? (
          <RenameForm
            name={list.name}
            onCancel={() => setRenaming(false)}
            onSave={(name) => {
              setRenaming(false)
              optimistic((l) => ({ ...l, name }), () => api.renameList(id, name))
            }}
          />
        ) : (
          <h1>{list.name}</h1>
        )}
        <div className="page-header__actions">
          <button type="button" className="button button--small" onClick={() => setAddingRecipe(true)}>
            + Rezept
          </button>
          {!renaming && (
            <button type="button" className="button button--small" onClick={() => setRenaming(true)}>
              Umbenennen
            </button>
          )}
          <button type="button" className="button button--small button--danger" onClick={deleteList}>
            Löschen
          </button>
        </div>
      </header>

      <AddItemForm
        listId={id}
        onAdded={(item) =>
          // Das Live-Event kann schneller sein als die Antwort: nicht doppelt einfügen.
          setData((l) => (l && !l.items.some((i) => i.id === item.id) ? { ...l, items: [...l.items, item] } : l))
        }
      />

      {actionError && <p className="error">{actionError}</p>}

      {list.items.length === 0 && <p className="muted">Die Liste ist leer.</p>}

      {open.length > 0 && (
        <ul className="items">
          {open.map((item) => (
            <ItemRow key={item.id} item={item} onToggle={toggle} onRemove={remove} onSave={saveEdit} />
          ))}
        </ul>
      )}

      {open.length === 0 && done.length > 0 && <p className="muted">Alles erledigt 🎉</p>}

      {done.length > 0 && (
        <section className="section">
          <div className="section__header">
            <h2 className="muted">Erledigt ({done.length})</h2>
            <button type="button" className="link-button" onClick={clearChecked}>
              Erledigte entfernen
            </button>
          </div>
          <ul className="items items--done">
            {done.map((item) => (
              <ItemRow key={item.id} item={item} onToggle={toggle} onRemove={remove} onSave={saveEdit} />
            ))}
          </ul>
        </section>
      )}

      {addingRecipe && (
        <RecipeToListDialog
          listId={id}
          onClose={() => setAddingRecipe(false)}
          onDone={() => {
            setAddingRecipe(false)
            reload()
          }}
        />
      )}
    </>
  )
}

/** Ein Eingabefeld: "2 l Milch" wird zu Name "Milch" und Menge "2 l". */
function AddItemForm({ listId, onAdded }: { listId: number; onAdded: (item: Item) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = parseIngredient(text)
    if (!parsed) return
    setBusy(true)
    setError(null)
    try {
      onAdded(await api.addItem(listId, parsed.name, formatQuantity(parsed) || null))
      setText('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form className="inline-form add-item" onSubmit={submit}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Was fehlt? z. B. 2 l Milch"
          aria-label="Neuer Eintrag"
          maxLength={200}
          enterKeyHint="done"
        />
        <button type="submit" className="button button--primary" disabled={busy || !text.trim()}>
          +
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </>
  )
}

interface ItemRowProps {
  item: Item
  onToggle: (item: Item) => void
  onRemove: (item: Item) => void
  onSave: (item: Item, name: string, quantity: string) => void
}

function ItemRow({ item, onToggle, onRemove, onSave }: ItemRowProps) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.name)
  const [quantity, setQuantity] = useState(item.quantity ?? '')

  if (editing) {
    return (
      <li className="item item--editing">
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            onSave(item, name.trim(), quantity.trim())
            setEditing(false)
          }}
        >
          <input className="item__qty-input" value={quantity} onChange={(e) => setQuantity(e.target.value)}
            placeholder="Menge" aria-label="Menge" maxLength={100} />
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" maxLength={200} autoFocus />
          <button type="submit" className="button button--primary button--small">
            OK
          </button>
          <button type="button" className="button button--small" onClick={() => setEditing(false)}>
            Abbrechen
          </button>
        </form>
      </li>
    )
  }

  const meta = [
    item.fromRecipe && `für ${item.fromRecipe}`,
    item.checked && item.checkedBy && `von ${item.checkedBy}`,
  ].filter(Boolean)

  return (
    <li className="item">
      <button
        type="button"
        className="item__main"
        onClick={() => onToggle(item)}
        aria-pressed={item.checked}
        title={item.checked ? 'Wieder auf die Liste' : 'Abhaken'}
      >
        <span className="item__check" aria-hidden="true">
          {item.checked ? '✓' : ''}
        </span>
        <span className="item__text">
          <span className="item__name">
            {item.quantity && <span className="item__qty">{item.quantity}</span>} {item.name}
          </span>
          {meta.length > 0 && <span className="item__meta">{meta.join(' · ')}</span>}
        </span>
      </button>
      <button
        type="button"
        className="icon-button icon-button--small"
        onClick={() => {
          setName(item.name)
          setQuantity(item.quantity ?? '')
          setEditing(true)
        }}
        aria-label={`${item.name} bearbeiten`}
      >
        ✎
      </button>
      <button type="button" className="icon-button" onClick={() => onRemove(item)} aria-label={`${item.name} löschen`}>
        ×
      </button>
    </li>
  )
}

function RenameForm({ name, onSave, onCancel }: { name: string; onSave: (n: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState(name)
  return (
    <form
      className="inline-form rename-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onSave(value.trim())
      }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} aria-label="Name der Liste" maxLength={200} autoFocus />
      <button type="submit" className="button button--primary button--small">
        OK
      </button>
      <button type="button" className="button button--small" onClick={onCancel}>
        Abbrechen
      </button>
    </form>
  )
}
