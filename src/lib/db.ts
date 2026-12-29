// IndexedDB storage (Dexie). Sync-ready per SPEC §2b:
//  - every record carries updatedAt + deviceId
//  - answers go into an append-only review log with UUIDs
//  - introductions (first time a new card was shown) are logged for the 10-a-day rule
import Dexie, { type EntityTable } from 'dexie'
import type { State } from 'ts-fsrs'
import type { Note } from './notes'
import type { FsrsCard, Grade } from './srs'

export interface CardRow {
  /** `${noteId}:p` — one production card per note */
  id: string
  noteId: string
  direction: 'production'
  /** FSRS memory state; null until the card is answered for the first time */
  fsrs: FsrsCard | null
  /** Copied from fsrs for indexing (New = 0 when fsrs is null) */
  state: State
  dueAt: Date
  updatedAt: number
  deviceId: string
}

export interface ReviewRow {
  id: string
  cardId: string
  grade: Grade
  reviewedAt: Date
  /** Study day key, e.g. 2026-12-04 */
  day: string
  stateBefore: State
  deviceId: string
}

export interface IntroRow {
  cardId: string
  firstShownAt: Date
  day: string
  deviceId: string
}

/** A local change waiting to be sent to the sync server (one row per record, newest wins). */
export interface OutboxRow {
  /** `${kind}:${id}` */
  key: string
  kind: 'review' | 'intro' | 'settings' | 'note'
  id: string
  /** JSON of the record, or {"deleted":true} */
  body: string
  updatedAt: number
}

export interface MetaRow {
  key: string
  value: unknown
}

export const db = new Dexie('arabic-cards') as Dexie & {
  notes: EntityTable<Note, 'id'>
  cards: EntityTable<CardRow, 'id'>
  reviews: EntityTable<ReviewRow, 'id'>
  intros: EntityTable<IntroRow, 'cardId'>
  meta: EntityTable<MetaRow, 'key'>
  outbox: EntityTable<OutboxRow, 'key'>
}

db.version(1).stores({
  notes: 'id, theme, priority, updatedAt',
  cards: 'id, noteId, state, dueAt, updatedAt',
  reviews: 'id, cardId, reviewedAt, day',
  intros: 'cardId, day',
  meta: 'key',
})
// v2: outbox for sync
db.version(2).stores({ outbox: 'key' })

export function outboxRow(kind: OutboxRow['kind'], id: string, record: object | null, updatedAt: number): OutboxRow {
  return { key: `${kind}:${id}`, kind, id, body: JSON.stringify(record ?? { deleted: true }), updatedAt }
}

export const cardIdFor = (noteId: string) => `${noteId}:p`

const DEVICE_KEY = 'arabic-cards:device'
/** A random id for this browser, used to tell devices apart when syncing. */
export function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}
