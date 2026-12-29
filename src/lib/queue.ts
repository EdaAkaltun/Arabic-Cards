// Builds today's study queue and applies the hard rules (SPEC §5):
//  - at most 10 new cards per study day (hard maximum, even if a higher limit is set)
//  - new cards only when there are no due Review/Relearning cards
//  - a new card counts the first time it is shown, not when it graduates
// Pure: give it plain data, get the queue back. Unit tested in queue.test.ts.
import { State } from 'ts-fsrs'

export const MAX_NEW_PER_DAY = 10
export const CATCH_UP_AT = 100
/** When nothing else is left, learning cards due within this many minutes are shown early (like Anki). */
export const LEARN_AHEAD_MIN = 20

export interface QueueCard {
  id: string
  state: State
  dueAt: Date
  priority: number
  theme: string
  order: number
  suspended?: boolean
}

export interface Intro {
  cardId: string
  day: string
}

export interface QueueInput<C extends QueueCard> {
  cards: C[]
  /** Introductions recorded so far (any day); only today's count */
  intros: Intro[]
  today: string
  now: Date
  dailyNew: number
  /** False while this device hasn't synced in the last 5 minutes (SPEC §2b): no new cards then */
  allowNew?: boolean
}

export interface Queue<C extends QueueCard> {
  /** Learning / relearning cards that are due now */
  learning: C[]
  /** Review cards that are due now */
  reviews: C[]
  /** New cards allowed right now (already gated) */
  newCards: C[]
  /** Review + Relearning cards due now: these block new cards */
  dueReviewCount: number
  introducedToday: number
  limit: number
  /** True while due reviews block today's new cards */
  locked: boolean
  /** Very large backlog: suggest reviewing in chunks */
  catchUp: boolean
  /** New cards held back until sync is up to date */
  waitingForSync: boolean
  /** Learning cards that are not due yet but can be shown early when nothing else is left */
  learnAhead: C[]
  /** When the next learning card becomes due (if any) */
  nextLearningAt: Date | null
}

export function clampDailyNew(n: number) {
  if (!Number.isFinite(n)) return MAX_NEW_PER_DAY
  return Math.min(MAX_NEW_PER_DAY, Math.max(0, Math.floor(n)))
}

/** Which cards were introduced on a given study day. */
export function introducedOn(intros: Intro[], day: string) {
  return new Set(intros.filter((i) => i.day === day).map((i) => i.cardId))
}

/**
 * New-card order: priority 1 → 2 → 3; inside a priority, one card from each theme in turn.
 * The rank is computed over ALL cards (studied ones too), so answering a card doesn't restart
 * the rotation: after the first greeting comes the first pronoun, not the second greeting.
 */
export function newCardRank<C extends QueueCard>(all: C[]): Map<string, number> {
  const rank = new Map<string, number>()
  const byPriority = new Map<number, C[]>()
  for (const c of all) {
    const list = byPriority.get(c.priority)
    if (list) list.push(c)
    else byPriority.set(c.priority, [c])
  }
  let pos = 0
  for (const p of [...byPriority.keys()].sort((a, b) => a - b)) {
    const byTheme = new Map<string, C[]>()
    for (const c of byPriority.get(p)!.sort((a, b) => a.order - b.order)) {
      const list = byTheme.get(c.theme)
      if (list) list.push(c)
      else byTheme.set(c.theme, [c])
    }
    const lists = [...byTheme.values()]
    for (let i = 0; lists.some((l) => i < l.length); i++) {
      for (const l of lists) if (i < l.length) rank.set(l[i].id, pos++)
    }
  }
  return rank
}

export function orderNewCards<C extends QueueCard>(cards: C[], rank = newCardRank(cards)): C[] {
  return [...cards].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0))
}

export function buildQueue<C extends QueueCard>({ cards, intros, today, now, dailyNew, allowNew = true }: QueueInput<C>): Queue<C> {
  const t = now.getTime()
  const active = cards.filter((c) => !c.suspended)
  const due = (c: C) => c.dueAt.getTime() <= t
  const byDue = (a: C, b: C) => a.dueAt.getTime() - b.dueAt.getTime()

  const learning = active.filter((c) => (c.state === State.Learning || c.state === State.Relearning) && due(c)).sort(byDue)
  const reviews = active.filter((c) => c.state === State.Review && due(c)).sort(byDue)
  const dueReviewCount = active.filter((c) => (c.state === State.Review || c.state === State.Relearning) && due(c)).length

  const limit = clampDailyNew(dailyNew)
  const shownToday = introducedOn(intros, today)
  const introducedToday = shownToday.size
  const locked = dueReviewCount > 0

  let newCards: C[] = []
  if (!locked) {
    const fresh = active.filter((c) => c.state === State.New)
    // Shown today but not answered yet: already counted, so they come back first without using a slot
    const pending = fresh.filter((c) => shownToday.has(c.id)).sort((a, b) => a.order - b.order)
    const slots = allowNew ? Math.max(0, limit - introducedToday) : 0
    const unseen = orderNewCards(
      fresh.filter((c) => !shownToday.has(c.id)),
      newCardRank(active),
    ).slice(0, slots)
    newCards = [...pending, ...unseen]
  }

  const waiting = active.filter((c) => (c.state === State.Learning || c.state === State.Relearning) && !due(c)).sort(byDue)
  const nothingLeft = learning.length === 0 && reviews.length === 0 && newCards.length === 0
  const learnAhead = nothingLeft ? waiting.filter((c) => c.dueAt.getTime() - t <= LEARN_AHEAD_MIN * 60_000) : []

  return {
    learning,
    reviews,
    newCards,
    dueReviewCount,
    introducedToday,
    limit,
    locked,
    catchUp: dueReviewCount > CATCH_UP_AT,
    waitingForSync: !allowNew && !locked,
    learnAhead,
    nextLearningAt: waiting[0]?.dueAt ?? null,
  }
}

/** The card to study next. */
export function nextCard<C extends QueueCard>(q: Queue<C>): C | undefined {
  return q.learning[0] ?? q.reviews[0] ?? q.newCards[0] ?? q.learnAhead[0]
}
