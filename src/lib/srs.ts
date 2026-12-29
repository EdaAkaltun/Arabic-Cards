// Thin wrapper around ts-fsrs v6 (FSRS-7 model, desired retention 0.9).
import { DefaultScheduler } from 'ts-fsrs'

export type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>
/** The FSRS memory state stored on each card (what review() returns) */
export type FsrsCard = ReturnType<Scheduler['review']>['card']
type PreviewItem = { grade: number; card: { dueAt: Date } }

// ts-fsrs v6 types review()/preview() generically over every FSRS model, which TypeScript can't
// match against the FSRS-7 card we store. At runtime they take exactly that card, so we call them
// through plain signatures. (Covered by queue.test.ts, which runs the real scheduler.)
type Loose = {
  review: (input: { card: unknown; grade: number; now: Date }) => ReturnType<Scheduler['review']>
  preview: (input: { card: unknown; now: Date }) => Iterable<PreviewItem>
}
const loose = (s: Scheduler) => s as unknown as Loose

export type Grade = 1 | 2 | 3 | 4

let scheduler: Promise<Scheduler> | null = null

/**
 * No fuzz on purpose: the same answers always give the same schedule, so every device can rebuild
 * a card from the synced review log and land on exactly the same due date.
 */
export function getScheduler(_legacyFuzz?: boolean) {
  return (scheduler ??= DefaultScheduler({ desiredRetention: 0.9, enableFuzz: false }))
}

/** Answer a card. A card that has never been studied has no FSRS state yet (null). */
export function answer(s: Scheduler, card: FsrsCard | null, grade: Grade, now: Date) {
  return loose(s).review({ card: card ?? s.newCard({ now }), grade, now })
}

/** When each rating would bring the card back. */
export function previewDue(s: Scheduler, card: FsrsCard | null, now: Date): Record<Grade, Date> {
  const out = {} as Record<Grade, Date>
  for (const item of loose(s).preview({ card: card ?? s.newCard({ now }), now })) out[item.grade as Grade] = new Date(item.card.dueAt)
  return out
}

const units: [number, string][] = [
  [365 * 24 * 60, 'year'],
  [30 * 24 * 60, 'month'],
  [24 * 60, 'day'],
  [60, 'hour'],
  [1, 'min'],
]

/** 90 000 ms → "2 min", 4 days → "4 days", 45 days → "1.5 months" */
export function formatInterval(ms: number) {
  const min = Math.max(1, Math.round(ms / 60_000))
  for (const [size, name] of units) {
    if (min >= size) {
      const v = min / size
      const n = v >= 10 || size <= 60 * 24 ? Math.round(v) : Math.round(v * 10) / 10
      return `${n} ${name}${n === 1 || name === 'min' ? '' : 's'}`
    }
  }
  return '1 min'
}
