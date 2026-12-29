// Pure merge rules for sync, kept free of the database so they can be unit tested.
import { answer, type FsrsCard, type Grade, type Scheduler } from './srs'

/** A card's memory state, rebuilt by replaying its answers in time order (null = never answered). */
export function replay(s: Scheduler, reviews: { grade: Grade; reviewedAt: Date | string }[]): FsrsCard | null {
  const sorted = [...reviews].sort((a, b) => +new Date(a.reviewedAt) - +new Date(b.reviewedAt))
  let card: FsrsCard | null = null
  for (const r of sorted) card = answer(s, card, r.grade, new Date(r.reviewedAt)).card
  return card
}

export interface Versioned {
  kind: string
  id: string
  updatedAt: number
}

/** Last write wins per (kind, id), the same rule the server uses. */
export function mergeLatest<T extends Versioned>(...lists: T[][]): Map<string, T> {
  const out = new Map<string, T>()
  for (const list of lists) {
    for (const item of list) {
      const key = `${item.kind}:${item.id}`
      const old = out.get(key)
      if (!old || item.updatedAt > old.updatedAt) out.set(key, item)
    }
  }
  return out
}

/** Freshness rule (SPEC §2b): new cards only when sync is off, or the last good sync is under 5 minutes old. */
export const FRESH_MS = 5 * 60_000
export function newCardsAllowed(sync: { enabled: boolean; lastOk: number | null }, now: number) {
  if (!sync.enabled) return true
  return sync.lastOk !== null && now - sync.lastOk < FRESH_MS
}
