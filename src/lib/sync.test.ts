// Sync rules (SPEC §2b): merged logs, rebuilt cards, the 10-a-day rule across devices, the 5-minute rule.
import { State } from 'ts-fsrs'
import { describe, expect, it } from 'vitest'
import { studyDayKey } from './day'
import { FRESH_MS, mergeLatest, newCardsAllowed, replay } from './merge'
import { buildQueue, type QueueCard } from './queue'
import { answer, getScheduler, type Grade } from './srs'

const T0 = new Date(2026, 11, 4, 10, 0)
const today = studyDayKey(T0)
const min = (m: number) => new Date(T0.getTime() + m * 60_000)

interface Review {
  kind: 'review'
  id: string
  updatedAt: number
  cardId: string
  grade: Grade
  reviewedAt: Date
  deviceId: string
}
const review = (id: string, cardId: string, grade: Grade, at: Date, deviceId: string): Review => ({
  kind: 'review',
  id,
  updatedAt: at.getTime(),
  cardId,
  grade,
  reviewedAt: at,
  deviceId,
})

const newCards = (n: number): QueueCard[] =>
  Array.from({ length: n }, (_, i) => ({ id: `n${i}`, state: State.New, dueAt: T0, priority: 1, theme: 't', order: i }))

describe('sync (SPEC §2b)', () => {
  it('two devices review different cards offline: both reviews are kept', () => {
    const phone = [review('a1', 'card-a', 3, min(0), 'phone')]
    const laptop = [review('b1', 'card-b', 4, min(1), 'laptop')]
    const merged = mergeLatest(phone, laptop)
    expect([...merged.values()].map((r) => r.id).sort()).toEqual(['a1', 'b1'])
  })

  it('same card on both devices: both answers kept, card rebuilt in time order', async () => {
    const s = await getScheduler()
    const phone = [review('p1', 'card-x', 3, min(0), 'phone')]
    const laptop = [review('l1', 'card-x', 1, min(30), 'laptop')]
    const merged = [...mergeLatest(phone, laptop).values()]
    expect(merged).toHaveLength(2)

    const step1 = answer(s, null, 3, min(0)).card
    const expected = answer(s, step1, 1, min(30)).card
    // Order of arrival doesn't matter: both devices end with the same card
    for (const order of [merged, [...merged].reverse()]) {
      const card = replay(s, order)!
      expect(card.state).toBe(expected.state)
      expect(new Date(card.dueAt).getTime()).toBe(new Date(expected.dueAt).getTime())
    }
  })

  it('6 new cards introduced on device A and 4 on device B: 0 new left on both after sync', () => {
    const intro = (i: number, dev: string) => ({ kind: 'intro', id: `n${i}`, cardId: `n${i}`, day: today, updatedAt: min(i).getTime(), deviceId: dev })
    const a = Array.from({ length: 6 }, (_, i) => intro(i, 'A'))
    const b = Array.from({ length: 4 }, (_, i) => intro(i + 6, 'B'))
    const intros = [...mergeLatest(a, b).values()]
    // all 10 shown and answered (no longer New) on one device or the other
    const cards = newCards(40).map((c, i) => (i < 10 ? { ...c, state: State.Learning, dueAt: min(600) } : c))
    const q = buildQueue({ cards, intros, today, now: min(20), dailyNew: 10, allowNew: true })
    expect(q.introducedToday).toBe(10)
    expect(q.newCards).toHaveLength(0)
  })

  it('not synced in the last 5 minutes: 0 new cards offered, reviews still offered', async () => {
    const s = await getScheduler()
    const past = new Date(T0.getTime() - 30 * 86_400_000)
    const fsrs = answer(s, null, 3, past).card
    const due: QueueCard = { id: 'r0', state: fsrs.state, dueAt: new Date(fsrs.dueAt), priority: 1, theme: 'r', order: 99 }

    const sync = { enabled: true, lastOk: T0.getTime() - FRESH_MS - 1 }
    const allowNew = newCardsAllowed(sync, T0.getTime())
    expect(allowNew).toBe(false)

    const q = buildQueue({ cards: [...newCards(20), due], intros: [], today, now: T0, dailyNew: 10, allowNew })
    expect(q.reviews.map((c) => c.id)).toEqual(['r0'])
    const afterReviews = buildQueue({ cards: newCards(20), intros: [], today, now: T0, dailyNew: 10, allowNew })
    expect(afterReviews.newCards).toHaveLength(0)
    expect(afterReviews.waitingForSync).toBe(true)
  })

  it('freshly synced, or no sync server at all: new cards allowed', () => {
    expect(newCardsAllowed({ enabled: true, lastOk: T0.getTime() - 60_000 }, T0.getTime())).toBe(true)
    expect(newCardsAllowed({ enabled: false, lastOk: null }, T0.getTime())).toBe(true)
    expect(newCardsAllowed({ enabled: true, lastOk: null }, T0.getTime())).toBe(false)
  })

  it('a reset on one device (newer deletion) wins over the old answer', () => {
    const answered = review('a1', 'card-a', 3, min(0), 'phone')
    const deleted = { ...answered, updatedAt: min(60).getTime(), deleted: true }
    expect(mergeLatest([answered], [deleted]).get('review:a1')).toMatchObject({ deleted: true })
    expect(mergeLatest([deleted], [answered]).get('review:a1')).toMatchObject({ deleted: true })
  })
})
