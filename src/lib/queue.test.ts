import { State } from 'ts-fsrs'
import { describe, expect, it } from 'vitest'
import { studyDayKey } from './day'
import { autoTags, notesFromCsv } from './notes'
import { buildQueue, clampDailyNew, nextCard, orderNewCards, type QueueCard } from './queue'
import { answer, formatInterval, getScheduler, type FsrsCard } from './srs'

interface TestCard extends QueueCard {
  fsrs: FsrsCard | null
}

const T0 = new Date(2026, 11, 4, 10, 0) // 4 Dec 2026, 10:00 local
const today = studyDayKey(T0)

function newCards(n: number, theme = 't'): TestCard[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${theme}${i}`,
    state: State.New,
    dueAt: T0,
    priority: 1,
    theme,
    order: i,
    fsrs: null,
  }))
}

/** Cards that were learned 5 days ago with "Good" and are due again now. */
async function dueReviews(n: number): Promise<TestCard[]> {
  const s = await getScheduler(false)
  const past = new Date(T0.getTime() - 30 * 86_400_000)
  return Array.from({ length: n }, (_, i) => {
    const fsrs = answer(s, null, 3, past).card
    return { id: `r${i}`, state: fsrs.state, dueAt: new Date(fsrs.dueAt), priority: 1, theme: 'r', order: 1000 + i, fsrs }
  })
}

describe('new-card gating (SPEC §5)', () => {
  it('0 due reviews and 0 introduced: up to 10 new cards', () => {
    const q = buildQueue({ cards: newCards(40), intros: [], today, now: T0, dailyNew: 10 })
    expect(q.locked).toBe(false)
    expect(q.newCards).toHaveLength(10)
  })

  it('3 due reviews: 0 new; after answering all 3: new cards are offered', async () => {
    const s = await getScheduler(false)
    const reviews = await dueReviews(3)
    expect(reviews.every((c) => c.state === State.Review && c.dueAt <= T0)).toBe(true)
    let cards: TestCard[] = [...reviews, ...newCards(20)]

    let q = buildQueue({ cards, intros: [], today, now: T0, dailyNew: 10 })
    expect(q.dueReviewCount).toBe(3)
    expect(q.locked).toBe(true)
    expect(q.newCards).toHaveLength(0)

    // answer the reviews one by one, as the Study screen does
    let now = T0
    for (let i = 0; i < 3; i++) {
      const card = nextCard(q)!
      expect(card.state).toBe(State.Review)
      now = new Date(now.getTime() + 10_000)
      const res = answer(s, card.fsrs, 3, now)
      cards = cards.map((c) => (c.id === card.id ? { ...c, fsrs: res.card, state: res.card.state, dueAt: new Date(res.card.dueAt) } : c))
      q = buildQueue({ cards, intros: [], today, now, dailyNew: 10 })
    }
    expect(q.dueReviewCount).toBe(0)
    expect(q.locked).toBe(false)
    expect(q.newCards).toHaveLength(10)
  })

  it('a relearning card that is due also blocks new cards', async () => {
    const s = await getScheduler(false)
    const [r] = await dueReviews(1)
    const lapse = answer(s, r.fsrs, 1, T0).card // Again → Relearning, due in 10 min
    const card = { ...r, state: lapse.state, dueAt: new Date(lapse.dueAt) }
    const later = new Date(new Date(lapse.dueAt).getTime() + 1000)
    const q = buildQueue({ cards: [card, ...newCards(5)], intros: [], today, now: later, dailyNew: 10 })
    expect(card.state).toBe(State.Relearning)
    expect(q.newCards).toHaveLength(0)
  })

  it('learning steps of new cards do not block new cards', () => {
    const learning: TestCard = { id: 'l', state: State.Learning, dueAt: T0, priority: 1, theme: 't', order: 99, fsrs: null }
    const q = buildQueue({ cards: [learning, ...newCards(5)], intros: [{ cardId: 'l', day: today }], today, now: T0, dailyNew: 10 })
    expect(q.locked).toBe(false)
    expect(q.newCards).toHaveLength(5)
    expect(nextCard(q)?.id).toBe('l') // learning comes first
  })

  it('10 already introduced today: 0 new', () => {
    const cards = newCards(30)
    const intros = cards.slice(0, 10).map((c) => ({ cardId: c.id, day: today }))
    const shown = cards.slice(0, 10).map((c) => ({ ...c, state: State.Learning, dueAt: new Date(T0.getTime() + 3_600_000) }))
    const q = buildQueue({ cards: [...shown, ...cards.slice(10)], intros, today, now: T0, dailyNew: 10 })
    expect(q.introducedToday).toBe(10)
    expect(q.newCards).toHaveLength(0)
  })

  it('a new card shown but not answered comes back without using another slot', () => {
    const cards = newCards(30)
    const intros = [{ cardId: cards[7].id, day: today }]
    const q = buildQueue({ cards, intros, today, now: T0, dailyNew: 10 })
    expect(q.newCards).toHaveLength(10) // 1 pending + 9 fresh
    expect(q.newCards[0].id).toBe(cards[7].id)
  })

  it('a limit of 25 is clamped to 10', () => {
    expect(clampDailyNew(25)).toBe(10)
    const q = buildQueue({ cards: newCards(40), intros: [], today, now: T0, dailyNew: 25 })
    expect(q.limit).toBe(10)
    expect(q.newCards).toHaveLength(10)
  })

  it('the day rolls over at 4 am, which resets the counter', () => {
    const lateNight = new Date(2026, 11, 5, 3, 59) // 5 Dec 03:59 still counts as 4 Dec
    const morning = new Date(2026, 11, 5, 4, 0)
    expect(studyDayKey(lateNight)).toBe('2026-12-04')
    expect(studyDayKey(morning)).toBe('2026-12-05')

    const cards = newCards(30)
    const intros = cards.slice(0, 10).map((c) => ({ cardId: c.id, day: studyDayKey(new Date(2026, 11, 4, 23, 0)) }))
    const rest = cards.slice(10)
    const before = buildQueue({ cards: rest, intros, today: studyDayKey(lateNight), now: lateNight, dailyNew: 10 })
    const after = buildQueue({ cards: rest, intros, today: studyDayKey(morning), now: morning, dailyNew: 10 })
    expect(before.newCards).toHaveLength(0)
    expect(after.newCards).toHaveLength(10)
  })

  it('over 100 due reviews: catch-up message and still 0 new', async () => {
    const reviews = await dueReviews(101)
    const q = buildQueue({ cards: [...reviews, ...newCards(5)], intros: [], today, now: T0, dailyNew: 10 })
    expect(q.catchUp).toBe(true)
    expect(q.newCards).toHaveLength(0)
  })

  it('suspended cards are never shown', () => {
    const cards = newCards(3).map((c, i) => ({ ...c, suspended: i < 2 }))
    expect(buildQueue({ cards, intros: [], today, now: T0, dailyNew: 10 }).newCards).toHaveLength(1)
  })
})

describe('new-card order', () => {
  it('priority 1 before 2, mixing themes in turn', () => {
    const cards: QueueCard[] = [
      { id: 'a1', state: State.New, dueAt: T0, priority: 2, theme: 'a', order: 0 },
      { id: 'a2', state: State.New, dueAt: T0, priority: 1, theme: 'a', order: 1 },
      { id: 'a3', state: State.New, dueAt: T0, priority: 1, theme: 'a', order: 2 },
      { id: 'b1', state: State.New, dueAt: T0, priority: 1, theme: 'b', order: 3 },
      { id: 'b2', state: State.New, dueAt: T0, priority: 1, theme: 'b', order: 4 },
    ]
    expect(orderNewCards(cards).map((c) => c.id)).toEqual(['a2', 'b1', 'a3', 'b2', 'a1'])
  })

  it('answering a card does not restart the theme rotation', () => {
    const a = newCards(5, 'a')
    const b = newCards(5, 'b').map((c) => ({ ...c, order: c.order + 10 }))
    // the first card of theme a has been learned already
    const learned = { ...a[0], state: State.Review, dueAt: new Date(T0.getTime() + 86_400_000) }
    const q = buildQueue({ cards: [learned, ...a.slice(1), ...b], intros: [{ cardId: a[0].id, day: today }], today, now: T0, dailyNew: 10 })
    expect(q.newCards.slice(0, 3).map((c) => c.id)).toEqual(['b0', 'a1', 'b1'])
  })
})

describe('notes and cards from the CSV', () => {
  const csv = `id,priority,en,eg_ar,eg_tr,kw_ar,kw_tr,msa_ar,msa_tr,type,notes
ad006,1,old (things),قديم,2adiim,قديم,gadiim,قديم,qadiim,w,Same spelling
fd002,1,water,مية,mayya,ماي,maay,ماء,maa2,w,`

  it('each row becomes exactly one note holding both the EG and KW forms', () => {
    const notes = notesFromCsv(csv, '/data/06c_drinks.csv', 0, 'dev')
    expect(notes).toHaveLength(2)
    const water = notes[1]
    expect(water.eg_ar).toBe('مية')
    expect(water.kw_ar).toBe('ماي')
    expect(water.theme).toBe('drinks')
    expect(water.tags).toEqual(['EG', 'KW', 'MSA', 'drinks', 'word', 'p1'])
  })

  it('identical EG/KW spelling: one note, tagged same-EG-KW, both forms kept', () => {
    const [old] = notesFromCsv(csv, '/data/09a_describing_things.csv', 0, 'dev')
    expect(old.tags).toContain('same-EG-KW')
    expect(old.eg_tr).toBe('2adiim')
    expect(old.kw_tr).toBe('gadiim')
  })

  it('no same-EG-KW tag when the spellings differ', () => {
    expect(autoTags({ theme: 't', type: 'w', priority: 1, eg_ar: 'مية', kw_ar: 'ماي', msa_ar: '' })).not.toContain('same-EG-KW')
  })
})

describe('interval labels', () => {
  it('formats short and long intervals', () => {
    expect(formatInterval(60_000)).toBe('1 min')
    expect(formatInterval(10 * 60_000)).toBe('10 min')
    expect(formatInterval(3 * 3_600_000)).toBe('3 hours')
    expect(formatInterval(4 * 86_400_000)).toBe('4 days')
    expect(formatInterval(45 * 86_400_000)).toBe('1.5 months')
  })
})
