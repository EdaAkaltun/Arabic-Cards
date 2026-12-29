// Picks the answer options for step 2 of the mini-lesson ("Pick the meaning").
// Pure: give it plain data, get the options back. Unit tested in lesson.test.ts.
import type { Note } from './notes'

export type LessonSide = 'eg' | 'kw'
export interface Option {
  id: string
  en: string
}

type Word = Pick<Note, 'id' | 'en' | 'theme' | 'type' | 'eg_ar' | 'kw_ar'>

/** "how are you? (to a man)" and "how are you? (to a woman)" count as the same meaning. */
const meaning = (en: string) =>
  en
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

const arabic = (w: Word, s: LessonSide) => (s === 'eg' ? w.eg_ar : w.kw_ar).trim()

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * The right answer plus up to `count - 1` wrong ones, shuffled. Wrong answers exist in every dialect
 * being practised and come from the same theme; other themes only fill in when the theme is too small.
 * Never two options with the same meaning, and never a word written the same as the answer.
 */
export function pickOptions(answer: Word, all: Word[], sides: LessonSide[], count = 4, random = Math.random): Option[] {
  const usable = all.filter((w) => w.id !== answer.id && w.en && sides.every((s) => arabic(w, s) && arabic(w, s) !== arabic(answer, s)))
  const sameTheme = shuffle(
    usable.filter((w) => w.theme === answer.theme),
    random,
  )
  const sameType = shuffle(
    usable.filter((w) => w.theme !== answer.theme && w.type === answer.type),
    random,
  )

  const used = new Set([meaning(answer.en)])
  const wrong: Option[] = []
  for (const w of [...sameTheme, ...sameType]) {
    if (wrong.length >= count - 1) break
    if (used.has(meaning(w.en))) continue
    used.add(meaning(w.en))
    wrong.push({ id: w.id, en: w.en })
  }
  return shuffle([{ id: answer.id, en: answer.en }, ...wrong], random)
}

/** A card picked wrongly in a lesson, waiting to be shown once more this session. */
export interface Repeat {
  cardId: string
  /** How many other cards were answered since; -1 while its own lesson is still open */
  after: number
}

export const REPEAT_AFTER = 3

/** After any answer: a repeat of that card is settled (it just came round again), the others move closer. */
export function stepRepeats(list: Repeat[], answeredId: string): Repeat[] {
  return list.filter((r) => r.cardId !== answeredId || r.after < 0).map((r) => ({ ...r, after: r.after + 1 }))
}

/** The repeat to show now: after a few other cards, or straight away when nothing else is left. */
export function dueRepeat(list: Repeat[], nothingLeft: boolean): Repeat | undefined {
  return list.find((r) => r.after >= (nothingLeft ? 0 : REPEAT_AFTER))
}
