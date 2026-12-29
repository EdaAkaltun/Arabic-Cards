import { readdirSync, readFileSync } from 'node:fs'
import { State } from 'ts-fsrs'
import { describe, expect, it } from 'vitest'
import { dueRepeat, pickOptions, REPEAT_AFTER, stepRepeats } from './lesson'
import { notesFromCsv, type Note } from './notes'
import { buildQueue, type Intro, type QueueCard } from './queue'

const DATA = new URL('../../data/', import.meta.url)
const notes: Note[] = readdirSync(DATA)
  .filter((f) => f.endsWith('.csv') && f !== 'pictograms.csv')
  .sort()
  .flatMap((f) => notesFromCsv(readFileSync(new URL(f, DATA), 'utf8'), f, 0, 'test'))
const byId = new Map(notes.map((n) => [n.id, n]))

describe('mini-lesson: pick the meaning', () => {
  it('every word gets 4 options: the answer once, no duplicate meanings', () => {
    for (const n of notes) {
      const options = pickOptions(n, notes, ['eg', 'kw'])
      expect(options, n.en).toHaveLength(4)
      expect(options.filter((o) => o.id === n.id)).toHaveLength(1)
      const meanings = options.map((o) =>
        o.en
          .replace(/\(.*?\)/g, '')
          .trim()
          .toLowerCase(),
      )
      expect(new Set(meanings).size, meanings.join(' | ')).toBe(4)
    }
  })

  it('wrong options have the dialect being practised and never look like the answer', () => {
    for (const side of ['eg', 'kw'] as const) {
      const ar = (n: Note) => (side === 'eg' ? n.eg_ar : n.kw_ar)
      for (const n of notes.filter(ar)) {
        for (const o of pickOptions(n, notes, [side])) {
          if (o.id === n.id) continue
          expect(ar(byId.get(o.id)!)).toBeTruthy()
          expect(ar(byId.get(o.id)!)).not.toBe(ar(n))
        }
      }
    }
  })

  it('wrong options come from the same theme when it is big enough', () => {
    const apple = notes.find((n) => n.theme === 'fruits')!
    for (const o of pickOptions(apple, notes, ['eg', 'kw'])) expect(byId.get(o.id)!.theme).toBe('fruits')
  })

  it('a theme that is too small is filled from other themes', () => {
    const small = notes.filter((n) => n.theme !== 'fruits' || n.id === 'fd040').concat({ ...notes[0], id: 'x', theme: 'tiny' })
    expect(pickOptions(small[small.length - 1], small, ['eg', 'kw'])).toHaveLength(4)
  })
})

describe('mini-lesson: counts as one new card', () => {
  it('being shown at every step uses one of the 10 slots, not three', () => {
    const now = new Date('2026-12-22T12:00:00')
    const cards: QueueCard[] = Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, state: State.New, dueAt: new Date(0), priority: 1, theme: 't', order: i }))
    // the intro log is keyed by card, but even repeated rows must count once
    const intros: Intro[] = [1, 2, 3].map(() => ({ cardId: 'c0', day: '2026-12-22' }))
    const q = buildQueue({ cards, intros, today: '2026-12-22', now, dailyNew: 10 })
    expect(q.introducedToday).toBe(1)
    expect(q.newCards).toHaveLength(10) // c0 (unfinished) + 9 unseen
  })
})

describe('mini-lesson: a wrong pick comes back once', () => {
  it('waits for a few other cards, then shows', () => {
    let list = [{ cardId: 'a', after: 0 }]
    expect(dueRepeat(list, false)).toBeUndefined()
    for (let i = 0; i < REPEAT_AFTER; i++) list = stepRepeats(list, `other${i}`)
    expect(dueRepeat(list, false)?.cardId).toBe('a')
  })
  it('shows straight away when nothing else is left', () => {
    expect(dueRepeat([{ cardId: 'a', after: 0 }], true)?.cardId).toBe('a')
  })
  it('rating it at the end of its own lesson does not use up the repeat', () => {
    expect(dueRepeat([{ cardId: 'a', after: -1 }], true)).toBeUndefined()
    expect(stepRepeats([{ cardId: 'a', after: -1 }], 'a')).toEqual([{ cardId: 'a', after: 0 }])
  })
  it('is dropped once the card has come round by itself', () => {
    expect(stepRepeats([{ cardId: 'a', after: 1 }], 'a')).toEqual([])
  })
})
