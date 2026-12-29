// Writing study actions to the database. Every change also goes into the outbox for sync.
import { State } from 'ts-fsrs'
import { db, deviceId, outboxRow } from './db'
import { studyDayKey } from './day'
import { replay } from './merge'
import { answer, getScheduler, type Grade, type Scheduler } from './srs'
import { requestSync } from './sync'

/** A new card counts toward today's 10 the first time it is shown (SPEC §5). */
export async function markShown(cardId: string, now: Date, startHour: number) {
  const added = await db.transaction('rw', db.cards, db.intros, db.outbox, async () => {
    const card = await db.cards.get(cardId)
    if (!card || card.state !== State.New) return false
    if (await db.intros.get(cardId)) return false
    const intro = { cardId, firstShownAt: now, day: studyDayKey(now, startHour), deviceId: deviceId() }
    await db.intros.add(intro)
    await db.outbox.put(outboxRow('intro', cardId, intro, now.getTime()))
    return true
  })
  if (added) requestSync()
}

/** Rate a card: update its FSRS state and append to the review log. */
export async function rateCard(cardId: string, grade: Grade, now: Date, startHour: number) {
  const s = await getScheduler()
  const dev = deviceId()
  const day = studyDayKey(now, startHour)
  await db.transaction('rw', db.cards, db.reviews, db.intros, db.outbox, async () => {
    const card = await db.cards.get(cardId)
    if (!card) return
    if (card.state === State.New && !(await db.intros.get(cardId))) {
      const intro = { cardId, firstShownAt: now, day, deviceId: dev }
      await db.intros.add(intro)
      await db.outbox.put(outboxRow('intro', cardId, intro, now.getTime()))
    }
    const res = answer(s, card.fsrs, grade, now)
    await db.cards.put({ ...card, fsrs: res.card, state: res.card.state, dueAt: new Date(res.card.dueAt), updatedAt: now.getTime(), deviceId: dev })
    const review = { id: crypto.randomUUID(), cardId, grade, reviewedAt: now, day, stateBefore: card.state, deviceId: dev }
    await db.reviews.add(review)
    await db.outbox.put(outboxRow('review', review.id, review, now.getTime()))
  })
  requestSync()
}

/**
 * Rebuild cards from their review logs (after a reset, or after answers arrive from another device).
 * Call inside a transaction that covers cards and reviews.
 */
export async function rebuildCards(cardIds: Iterable<string>, s: Scheduler, now: Date) {
  for (const cardId of cardIds) {
    const card = await db.cards.get(cardId)
    if (!card) continue
    const fsrs = replay(s, await db.reviews.where('cardId').equals(cardId).toArray())
    await db.cards.put({
      ...card,
      fsrs,
      state: fsrs ? fsrs.state : State.New,
      dueAt: fsrs ? new Date(fsrs.dueAt) : new Date(0),
      updatedAt: now.getTime(),
    })
  }
}

/**
 * Undo today's study: today's answers and new-card introductions are removed, and every card
 * answered today goes back to how it was before (rebuilt from its earlier answers, or new again).
 */
export async function resetToday(now: Date, startHour: number) {
  const s = await getScheduler()
  const day = studyDayKey(now, startHour)
  const at = now.getTime()
  await db.transaction('rw', [db.cards, db.reviews, db.intros, db.outbox], async () => {
    const reviews = await db.reviews.where('day').equals(day).toArray()
    const intros = await db.intros.where('day').equals(day).toArray()
    await db.reviews.bulkDelete(reviews.map((r) => r.id))
    await db.intros.bulkDelete(intros.map((i) => i.cardId))
    await db.outbox.bulkPut([...reviews.map((r) => outboxRow('review', r.id, null, at)), ...intros.map((i) => outboxRow('intro', i.cardId, null, at))])
    await rebuildCards(new Set(reviews.map((r) => r.cardId)), s, now)
  })
  requestSync()
}
