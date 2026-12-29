// Live study data for the Today screen: cards + notes from the database, today's queue, last 7 days.
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DemoCard } from '../data/demo'
import { demoCards } from '../data/demo'
import { pictures } from '../data/pictures'
import { db, type CardRow } from './db'
import { lastStudyDays, studyDayKey } from './day'
import type { Note } from './notes'
import { buildQueue, nextCard } from './queue'
import { useSeedState } from './seed'
import { useSettings } from './settings'
import { newCardsAllowed } from './merge'
import { useSyncStatus } from './sync'

export interface StudyCard extends CardRow {
  note: Note
  priority: number
  theme: string
  order: number
  suspended: boolean
}

// Hand-vowelled voice text and pictures from the design phase (more pictures arrive in Phase 3)
const extras = new Map(demoCards.map((c) => [c.id, c]))

/** What the card face needs, built from a note. */
export function cardView(n: Note): DemoCard {
  const x = extras.get(n.id)
  return {
    id: n.id,
    en: n.en,
    eg: x && x.eg.ar === n.eg_ar ? { ...x.eg, tr: n.eg_tr } : { ar: n.eg_ar, tr: n.eg_tr, say: '' },
    kw: x && x.kw.ar === n.kw_ar ? { ...x.kw, tr: n.kw_tr } : { ar: n.kw_ar, tr: n.kw_tr, say: '' },
    msa: { ar: n.msa_ar, tr: n.msa_tr },
    note: n.notes || undefined,
    pic: pictures.get(n.id),
  }
}

export function useStudy() {
  const { settings } = useSettings()
  const startHour = settings.dayStartHour
  const seed = useSeedState()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])
  const refresh = useCallback(() => setNow(new Date()), [])

  const today = studyDayKey(now, startHour)
  const week = lastStudyDays(now, 7, startHour)
  const weekKey = week.join(',')

  const notes = useLiveQuery(() => db.notes.toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const intros = useLiveQuery(() => db.intros.where('day').equals(today).toArray(), [today])
  const recent = useLiveQuery(() => db.reviews.where('day').anyOf(weekKey.split(',')).toArray(), [weekKey])

  const studyCards = useMemo(() => {
    if (!notes || !cards) return []
    const byId = new Map(notes.map((n) => [n.id, n]))
    const out: StudyCard[] = []
    for (const c of cards) {
      const n = byId.get(c.noteId)
      if (n) out.push({ ...c, note: n, priority: n.priority, theme: n.theme, order: n.order, suspended: n.suspended })
    }
    return out
  }, [notes, cards])

  const sync = useSyncStatus()
  const allowNew = newCardsAllowed(sync, now.getTime())
  const queue = useMemo(
    () => buildQueue({ cards: studyCards, intros: intros ?? [], today, now, dailyNew: settings.dailyNew, allowNew }),
    [studyCards, intros, today, now, settings.dailyNew, allowNew],
  )

  const perDay = useMemo(() => week.map((d) => ({ day: d, n: (recent ?? []).filter((r) => r.day === d).length })), [weekKey, recent]) // eslint-disable-line react-hooks/exhaustive-deps

  const ready = seed !== 'loading' && notes !== undefined && cards !== undefined && intros !== undefined && recent !== undefined

  return {
    seed,
    ready,
    empty: notes !== undefined && notes.length === 0,
    now,
    refresh,
    notes: notes ?? [],
    studyCards,
    queue,
    // No card before today's introductions are loaded: they count toward the 10 a day
    current: ready ? nextCard(queue) : undefined,
    doneToday: perDay[perDay.length - 1]?.n ?? 0,
    perDay,
  }
}
