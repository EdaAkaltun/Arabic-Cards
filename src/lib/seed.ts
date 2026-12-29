// Loads data/*.csv into the database on start (SPEC §3):
//  - rows whose id is new become a note + one card
//  - rows the user has not edited are refreshed from the CSV (e.g. a theme was split)
//  - rows the user edited are never overwritten
//  - progress (cards, reviews) is never touched
import { useSyncExternalStore } from 'react'
import { db, cardIdFor, deviceId, type CardRow } from './db'
import { csvChanged, notesFromCsv, type Note } from './notes'

const files = import.meta.glob(['/data/*.csv', '!/data/pictograms.csv'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

function hash(text: string) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0
  return String(h)
}

export function seedNotes(dev = deviceId()): Note[] {
  let order = 0
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([path, text]) => {
      const notes = notesFromCsv(text, path, order, dev)
      order += notes.length
      return notes
    })
}

/** Returns how many notes were added and refreshed. Skips the work if the CSVs haven't changed. */
export async function importSeed(): Promise<{ added: number; refreshed: number }> {
  const all = Object.keys(files)
    .sort()
    .map((k) => k + files[k])
    .join('\n')
  const version = hash(all)
  const stored = await db.meta.get('seedVersion')
  if (stored?.value === version) return { added: 0, refreshed: 0 }

  const dev = deviceId()
  const now = Date.now()
  const fresh = seedNotes(dev)
  let added = 0
  let refreshed = 0

  await db.transaction('rw', db.notes, db.cards, db.meta, async () => {
    const existing = await db.notes.bulkGet(fresh.map((n) => n.id))
    const addNotes: Note[] = []
    const addCards: CardRow[] = []
    const update: Note[] = []
    fresh.forEach((n, i) => {
      const old = existing[i]
      if (!old) {
        addNotes.push(n)
        addCards.push({ id: cardIdFor(n.id), noteId: n.id, direction: 'production', fsrs: null, state: 0, dueAt: new Date(0), updatedAt: now, deviceId: dev })
      } else if (!old.editedByUser && csvChanged(old, n)) {
        update.push({ ...old, ...pickCsv(n), updatedAt: now, deviceId: dev })
      }
    })
    await db.notes.bulkAdd(addNotes)
    // a card may already exist (e.g. restored from a backup): only add missing ones
    const haveCards = await db.cards.bulkGet(addCards.map((c) => c.id))
    await db.cards.bulkAdd(addCards.filter((_, i) => !haveCards[i]))
    await db.notes.bulkPut(update)
    await db.meta.put({ key: 'seedVersion', value: version })
    added = addNotes.length
    refreshed = update.length
  })
  return { added, refreshed }
}

function pickCsv(n: Note) {
  const { theme, themeLabel, order, priority, type, en, eg_ar, eg_tr, kw_ar, kw_tr, msa_ar, msa_tr, notes, tags } = n
  return { theme, themeLabel, order, priority, type, en, eg_ar, eg_tr, kw_ar, kw_tr, msa_ar, msa_tr, notes, tags }
}

// Start-up loading state, so screens can show "Loading…" instead of an empty list
type SeedState = 'loading' | 'done' | 'error'
let seedState: SeedState = 'loading'
const listeners = new Set<() => void>()
function setSeedState(s: SeedState) {
  seedState = s
  listeners.forEach((l) => l())
}

let seeded: Promise<void> | null = null
/** Resolves once the word lists are in the database (sync waits for this). */
export const seedReady = () => seeded ?? Promise.resolve()

export function startSeed() {
  const t0 = performance.now()
  seeded = importSeed()
    .then((r) => {
      if (r.added || r.refreshed) console.info(`Word lists: ${r.added} added, ${r.refreshed} updated in ${Math.round(performance.now() - t0)} ms`)
      setSeedState('done')
    })
    .catch((err) => {
      console.error('Could not load the word lists', err)
      setSeedState('error')
    })
  return seeded
}

export function useSeedState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => seedState,
  )
}
