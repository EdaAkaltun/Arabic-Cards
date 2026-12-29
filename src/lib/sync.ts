// Sync with the server (worker/index.ts), SPEC §2b.
// Offline-first: studying never waits for this. Local changes wait in the outbox; each round pushes
// them and pulls whatever other devices wrote since our cursor. Cards are rebuilt from the merged
// review log, so answers made offline on two devices both count.
import { useSyncExternalStore } from 'react'
import { db, deviceId, outboxRow, type IntroRow, type ReviewRow } from './db'
import { seedReady } from './seed'
import { getScheduler } from './srs'
import { rebuildCards } from './study'

export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'signin' | 'error'
export interface SyncStatus {
  state: SyncState
  /** The server has answered at least once on this device, so the 5-minute rule applies */
  enabled: boolean
  /** Time of the last successful sync (this session) */
  lastOk: number | null
  /** Email of the person signed in (from Cloudflare Access), once the server has answered */
  user: string | null
}

interface Item {
  kind: string
  id: string
  body: string
  updatedAt: number
  deviceId: string
}

const ON_KEY = 'arabic-cards:sync-on'
const hasStorage = typeof localStorage !== 'undefined'
const startsOn = hasStorage && localStorage.getItem(ON_KEY) === '1'
let status: SyncStatus = { state: startsOn ? 'syncing' : 'local', enabled: startsOn, lastOk: null, user: null }
const listeners = new Set<() => void>()
function set(next: Partial<SyncStatus>) {
  status = { ...status, ...next }
  listeners.forEach((l) => l())
}

export function useSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}

/* ---------- settings travel through sync too (last change wins) ---------- */
type SettingsHandler = (settings: unknown, updatedAt: number) => void
let onSettings: SettingsHandler | null = null
export function setSettingsHandler(h: SettingsHandler) {
  onSettings = h
}
export async function queueSettings(settings: object, updatedAt: number) {
  await db.outbox.put(outboxRow('settings', 'main', settings, updatedAt))
  requestSync()
}

/* ---------- when to sync ---------- */
let timer: ReturnType<typeof setTimeout> | undefined
/** Sync soon (debounced), e.g. a few seconds after answering a card. */
export function requestSync(delay = 3000) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

export function startSync() {
  void syncNow()
  const visible = () => document.visibilityState === 'visible'
  setInterval(() => {
    if (visible()) void syncNow()
  }, 60_000)
  addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (visible()) void syncNow()
  })
}

let running: Promise<void> | null = null
let again = false
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = run().finally(() => {
    running = null
    if (again) {
      again = false
      void syncNow()
    }
  })
  return running
}

function switchOff() {
  if (hasStorage) localStorage.removeItem(ON_KEY)
  set({ state: 'local', enabled: false, lastOk: null })
}

async function run() {
  await seedReady()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    set({ state: status.enabled ? 'offline' : 'local' })
    return
  }
  if (status.enabled) set({ state: 'syncing' })
  const me = deviceId()
  try {
    if (!(await db.meta.get('syncBackfill'))) await backfill()
    for (let round = 0; round < 100; round++) {
      const out = await db.outbox.limit(200).toArray()
      const since = Number((await db.meta.get('syncCursor'))?.value ?? 0)
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        redirect: 'manual', // an expired Cloudflare Access login answers with a redirect
        body: JSON.stringify({ since, push: out.map((o) => ({ kind: o.kind, id: o.id, body: o.body, updatedAt: o.updatedAt, deviceId: me })) }),
      })
      if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return set({ state: 'signin' })
      const isJson = res.headers.get('content-type')?.includes('application/json')
      // No sync server here (the local dev server) or it is not set up yet: work on this device only
      if (!isJson || res.status === 404 || res.status === 503) return switchOff()
      if (!res.ok) return set({ state: 'error' })
      const data = (await res.json()) as { user?: string; items: Item[]; cursor: number; more: boolean }
      // Someone else signed in on this browser: start from their progress, not the previous person's
      if (data.user) {
        const before = (await db.meta.get('syncUser'))?.value as string | undefined
        if (before && before !== data.user) {
          await forgetLocalProgress()
          await db.meta.put({ key: 'syncUser', value: data.user })
          continue
        }
        if (!before) await db.meta.put({ key: 'syncUser', value: data.user })
        if (status.user !== data.user) set({ user: data.user })
      }
      // A fresh device (cursor 0) takes everything, its own earlier records included
      await apply(data.items, since === 0 ? null : me)
      await db.transaction('rw', db.outbox, db.meta, async () => {
        for (const o of out) {
          const cur = await db.outbox.get(o.key)
          if (cur && cur.updatedAt === o.updatedAt && cur.body === o.body) await db.outbox.delete(o.key)
        }
        await db.meta.put({ key: 'syncCursor', value: data.cursor })
      })
      if (!data.more && (await db.outbox.count()) === 0) break
    }
    if (hasStorage) localStorage.setItem(ON_KEY, '1')
    set({ state: 'synced', enabled: true, lastOk: Date.now() })
  } catch (err) {
    console.warn('Sync failed, will try again', err)
    set({ state: status.enabled ? 'offline' : 'local' })
  }
}

/** Clear this browser's progress (used when a different person signs in). The word lists stay. */
async function forgetLocalProgress() {
  await db.transaction('rw', [db.cards, db.reviews, db.intros, db.outbox, db.meta], async () => {
    await db.reviews.clear()
    await db.intros.clear()
    await db.outbox.clear()
    await db.cards.toCollection().modify({ fsrs: null, state: 0, dueAt: new Date(0) })
    await db.meta.bulkDelete(['syncCursor', 'syncUser'])
    await db.meta.put({ key: 'syncBackfill', value: Date.now() })
  })
}

/** First sync on this device: queue everything studied so far, so nothing done before sync is lost. */
async function backfill() {
  await db.transaction('rw', [db.reviews, db.intros, db.outbox, db.meta], async () => {
    const reviews = await db.reviews.toArray()
    const intros = await db.intros.toArray()
    await db.outbox.bulkPut([
      ...reviews.map((r) => outboxRow('review', r.id, r, new Date(r.reviewedAt).getTime())),
      ...intros.map((i) => outboxRow('intro', i.cardId, i, new Date(i.firstShownAt).getTime())),
    ])
    await db.meta.put({ key: 'syncBackfill', value: Date.now() })
  })
}

/** Write records from other devices into this device's database and rebuild the cards they touch. */
async function apply(items: Item[], skipDevice: string | null) {
  const s = await getScheduler()
  let settings: Item | null = null
  await db.transaction('rw', [db.cards, db.reviews, db.intros], async () => {
    const touched = new Set<string>()
    for (const it of items) {
      if (skipDevice && it.deviceId === skipDevice) continue
      let body: Record<string, unknown>
      try {
        body = JSON.parse(it.body)
      } catch {
        continue // unreadable record: skip it rather than stop syncing
      }
      if (it.kind === 'review') {
        if (body.deleted) {
          const old = await db.reviews.get(it.id)
          if (old) {
            touched.add(old.cardId)
            await db.reviews.delete(it.id)
          }
        } else if (typeof body.cardId === 'string' && [1, 2, 3, 4].includes(body.grade as number)) {
          await db.reviews.put({ ...(body as object), id: it.id, reviewedAt: new Date(body.reviewedAt as string) } as ReviewRow)
          touched.add(body.cardId)
        }
      } else if (it.kind === 'intro') {
        if (body.deleted) await db.intros.delete(it.id)
        else if (typeof body.day === 'string')
          await db.intros.put({ ...(body as object), cardId: it.id, firstShownAt: new Date(body.firstShownAt as string) } as IntroRow)
      } else if (it.kind === 'settings') {
        if (!settings || it.updatedAt > settings.updatedAt) settings = it
      }
    }
    await rebuildCards(touched, s, new Date())
  })
  const latest = settings as Item | null
  if (latest) onSettings?.(JSON.parse(latest.body), latest.updatedAt)
}
