import { describe, expect, it } from 'vitest'
import { backupFileName, backupText, introsAfterLoad, parseBackup } from './backup'
import type { IntroRow, ReviewRow } from './db'
import { buildQueue, type QueueCard } from './queue'
import { defaultSettings } from './settings'

const now = new Date('2026-12-22T12:00:00Z')
const review: ReviewRow = { id: 'r1', cardId: 'fd002:p', grade: 3, reviewedAt: now, day: '2026-12-22', stateBefore: 0, deviceId: 'phone' }
const intro = (cardId: string, day = '2026-12-22'): IntroRow => ({ cardId, firstShownAt: now, day, deviceId: 'phone' })
const file = (change: object) => JSON.stringify({ ...JSON.parse(backupText([review], [intro('fd002:p')], defaultSettings, now)), ...change })

describe('progress file', () => {
  it('gives back exactly what was saved', () => {
    const b = parseBackup(backupText([review], [intro('fd002:p')], { ...defaultSettings, practice: 'kw' }, now))
    expect(b.reviews).toEqual([review])
    expect(b.intros).toEqual([intro('fd002:p')])
    expect(b.settings).toEqual({ ...defaultSettings, practice: 'kw' })
    expect(b.savedAt).toEqual(now)
  })

  it('refuses other files, newer formats and damaged records', () => {
    expect(() => parseBackup('hello')).toThrow(/isn't a Cards progress file/)
    expect(() => parseBackup('[]')).toThrow(/isn't a Cards progress file/)
    expect(() => parseBackup('{"app":"other"}')).toThrow(/isn't a Cards progress file/)
    expect(() => parseBackup(file({ format: 2 }))).toThrow(/newer version/)
    expect(() => parseBackup(file({ reviews: undefined }))).toThrow(/damaged/)
    expect(() => parseBackup(file({ reviews: [{ ...review, grade: 9 }] }))).toThrow(/damaged/)
    expect(() => parseBackup(file({ reviews: [{ ...review, reviewedAt: 'soon' }] }))).toThrow(/damaged/)
    expect(() => parseBackup(file({ intros: [{ cardId: 'x' }] }))).toThrow(/damaged/)
  })

  it('skips settings it cannot use, and can never raise the daily limit', () => {
    const b = parseBackup(file({ settings: { dailyNew: 50, mainColor: 'red;', practice: 'fr', msa: false, extra: 1 } }))
    expect(b.settings).toEqual({ msa: false })
  })

  it('names the file after the day', () => {
    expect(backupFileName(new Date(2026, 11, 22, 1))).toBe('cards-progress-2026-12-22.json')
  })
})

describe('loading a file and the 10-a-day rule', () => {
  it("today's new cards on this device still count after loading an older file", () => {
    const here = Array.from({ length: 10 }, (_, i) => intro(`c${i}`))
    const intros = introsAfterLoad(here, [intro('old', '2026-12-01')], '2026-12-22')
    const cards: QueueCard[] = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, state: 0, dueAt: new Date(0), priority: 1, theme: 't', order: i }))
    const q = buildQueue({ cards, intros, today: '2026-12-22', now, dailyNew: 10 })
    expect(q.introducedToday).toBe(10)
    expect(q.newCards.every((c) => here.some((i) => i.cardId === c.id))).toBe(true)
  })

  it('older introductions on this device are replaced by the file', () => {
    expect(introsAfterLoad([intro('a', '2026-12-01')], [intro('b', '2026-12-02')], '2026-12-22').map((i) => i.cardId)).toEqual(['b'])
  })
})
