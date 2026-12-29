// Progress as a file: download it on one device, load it on another. No server needed.
// The file holds the answers, the new-card introductions and the settings. Cards are rebuilt from the answers.
import { db, deviceId, outboxRow, type IntroRow, type ReviewRow } from './db'
import { studyDayKey } from './day'
import { seedReady } from './seed'
import { defaultSettings, type Settings } from './settings'
import { getScheduler } from './srs'
import { rebuildCards } from './study'
import { requestSync } from './sync'

const APP = 'cards-progress'
const FORMAT = 1

export interface Backup {
  savedAt: Date
  settings: Partial<Settings>
  reviews: ReviewRow[]
  intros: IntroRow[]
}

export function backupText(reviews: ReviewRow[], intros: IntroRow[], settings: Settings, now: Date): string {
  return JSON.stringify({ app: APP, format: FORMAT, savedAt: now, settings, reviews, intros })
}

export const backupFileName = (now: Date) => `cards-progress-${studyDayKey(now, 0)}.json`

const choices: Partial<Record<keyof Settings, readonly string[]>> = {
  practice: ['both', 'eg', 'kw'],
  direction: ['en-ar', 'ar-en', 'mixed'],
  voice: ['man', 'woman'],
  arFont: ['Noto Naskh Arabic', 'Amiri', 'Scheherazade New'],
  translitStyle: ['friendly', 'original'],
}

/** Keeps only settings this app knows, with values it can use. */
function pickSettings(raw: unknown): Partial<Settings> {
  const out: Record<string, unknown> = {}
  if (!isObject(raw)) return out
  for (const key of Object.keys(defaultSettings) as (keyof Settings)[]) {
    const v = raw[key]
    if (typeof v !== typeof defaultSettings[key]) continue
    if (choices[key] && !choices[key].includes(v as string)) continue
    if (key === 'mainColor' && !/^#[0-9a-f]{6}$/i.test(v as string)) continue
    if (key === 'dailyNew' && !(Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10)) continue
    if (key === 'dayStartHour' && !(Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6)) continue
    out[key] = v
  }
  return out
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const toDate = (v: unknown) => new Date(typeof v === 'string' ? v : NaN)
const isDate = (v: unknown) => !Number.isNaN(toDate(v).getTime())

export class BackupError extends Error {}
const DAMAGED = 'This file is damaged, so nothing was changed. Try downloading your progress again.'

/** Reads a progress file. Throws a BackupError with a message for the user if anything in it is wrong. */
export function parseBackup(text: string): Backup {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new BackupError("This isn't a Cards progress file.")
  }
  if (!isObject(parsed) || parsed.app !== APP) throw new BackupError("This isn't a Cards progress file.")
  if (typeof parsed.format !== 'number' || parsed.format > FORMAT) {
    throw new BackupError('This file comes from a newer version of Cards. Reload this page to update, then try again.')
  }
  if (!Array.isArray(parsed.reviews) || !Array.isArray(parsed.intros) || !isDate(parsed.savedAt)) throw new BackupError(DAMAGED)

  const reviews = parsed.reviews.map((r: unknown): ReviewRow => {
    const ok = isObject(r) && isText(r.id) && isText(r.cardId) && isDay(r.day) && isDate(r.reviewedAt) && [1, 2, 3, 4].includes(r.grade as number)
    if (!ok || ![0, 1, 2, 3].includes(r.stateBefore as number)) throw new BackupError(DAMAGED)
    return {
      id: r.id as string,
      cardId: r.cardId as string,
      grade: r.grade as ReviewRow['grade'],
      reviewedAt: toDate(r.reviewedAt),
      day: r.day as string,
      stateBefore: r.stateBefore as ReviewRow['stateBefore'],
      deviceId: isText(r.deviceId) ? r.deviceId : 'file',
    }
  })
  const intros = parsed.intros.map((i: unknown): IntroRow => {
    if (!isObject(i) || !isText(i.cardId) || !isDay(i.day) || !isDate(i.firstShownAt)) throw new BackupError(DAMAGED)
    return { cardId: i.cardId, day: i.day, firstShownAt: toDate(i.firstShownAt), deviceId: isText(i.deviceId) ? i.deviceId : 'file' }
  })
  return { savedAt: toDate(parsed.savedAt), settings: pickSettings(parsed.settings), reviews, intros }
}

/**
 * The new-card introductions after loading a file. The file replaces what is here, except that cards already
 * introduced here today still count: loading an older file must never give more than 10 new cards in a day.
 */
export function introsAfterLoad(here: IntroRow[], file: IntroRow[], today: string): IntroRow[] {
  const out = new Map(file.map((i) => [i.cardId, i]))
  for (const i of here) if (i.day === today) out.set(i.cardId, i)
  return [...out.values()]
}

/** This device's progress, ready to save as a file. */
export async function readProgress(settings: Settings, now: Date): Promise<string> {
  const [reviews, intros] = await db.transaction('r', db.reviews, db.intros, () => Promise.all([db.reviews.toArray(), db.intros.toArray()]))
  return backupText(reviews, intros, settings, now)
}

/** Replaces this device's progress with the file's. All or nothing: if a step fails, the old progress stays. */
export async function loadProgress(backup: Backup, now: Date, startHour: number) {
  await seedReady()
  const s = await getScheduler()
  const at = now.getTime()
  await db.transaction('rw', [db.cards, db.reviews, db.intros, db.outbox], async () => {
    const oldReviews = await db.reviews.toArray()
    const oldIntros = await db.intros.toArray()
    const intros = introsAfterLoad(oldIntros, backup.intros, studyDayKey(now, startHour))
    const keepReviews = new Set(backup.reviews.map((r) => r.id))
    const keepIntros = new Set(intros.map((i) => i.cardId))

    await db.reviews.clear()
    await db.intros.clear()
    await db.reviews.bulkPut(backup.reviews)
    await db.intros.bulkPut(intros)
    // Where sync is on, other devices follow; elsewhere these rows simply wait
    const me = deviceId()
    await db.outbox.bulkPut([
      ...oldReviews.filter((r) => !keepReviews.has(r.id)).map((r) => outboxRow('review', r.id, null, at)),
      ...oldIntros.filter((i) => !keepIntros.has(i.cardId)).map((i) => outboxRow('intro', i.cardId, null, at)),
      ...backup.reviews.map((r) => outboxRow('review', r.id, { ...r, deviceId: me }, at)),
      ...intros.map((i) => outboxRow('intro', i.cardId, { ...i, deviceId: me }, at)),
    ])
    await rebuildCards(new Set([...oldReviews, ...backup.reviews].map((r) => r.cardId)), s, now)
  })
  requestSync()
}

export const countReviews = () => db.reviews.count()
