import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArabicPanel, Pictogram, PlayButton, Translit, sideName, useSides, type Side } from '../components/card'
import { LessonSteps, PickStep, SeeStep, type LessonStep } from '../components/Lesson'
import { Icon } from '../components/ui'
import type { DemoCard } from '../data/demo'
import { dueRepeat, stepRepeats, type Repeat } from '../lib/lesson'
import { useSettings } from '../lib/settings'
import { formatInterval, getScheduler, previewDue, type Grade, type Scheduler } from '../lib/srs'
import { markShown, rateCard } from '../lib/study'
import { cardView, useStudy, type StudyCard } from '../lib/useStudy'
import { speak } from '../lib/voice'

const EASE = [0.22, 1, 0.36, 1] as const
const ratings: { r: Grade; label: string }[] = [
  { r: 1, label: 'Again' },
  { r: 2, label: 'Hard' },
  { r: 3, label: 'Good' },
  { r: 4, label: 'Easy' },
]

// Rating moves the card: Again slides left, Hard/Good/Easy slide right (custom = direction)
const cardMotion: Variants = {
  enter: { opacity: 0, y: 16, scale: 0.98 },
  center: { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0, transition: { duration: 0.3, ease: EASE } },
  exit: (d: number) => ({ opacity: 0, x: `${d * 110}%`, rotate: d * 5, transition: { duration: 0.25, ease: [0.4, 0, 1, 1] } }),
}

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
const shortDay = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' })
const nf = new Intl.NumberFormat()

function greeting(d: Date) {
  const h = d.getHours()
  return h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير'
}

/* ---------- Right panel: today's progress ---------- */
function ProgressRing({ left, total }: { left: number; total: number }) {
  const C = 2 * Math.PI * 54
  const done = total === 0 ? 1 : (total - left) / total
  return (
    <svg viewBox="0 0 132 132" className="size-[132px] shrink-0" role="img" aria-label={`${left} cards left today`}>
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-eg)" />
          <stop offset="1" stopColor="var(--color-kw)" />
        </linearGradient>
      </defs>
      <circle cx="66" cy="66" r="54" fill="none" strokeWidth="12" className="stroke-ink/10" />
      <motion.circle
        cx="66"
        cy="66"
        r="54"
        fill="none"
        strokeWidth="12"
        strokeLinecap="round"
        stroke="url(#ringGrad)"
        strokeDasharray={C}
        initial={false}
        animate={{ strokeDashoffset: C * (1 - done) }}
        transition={{ duration: 0.9, ease: EASE }}
        style={{ rotate: -90, transformOrigin: '50% 50%', filter: 'drop-shadow(0 0 6px var(--glow-eg))' }}
      />
      <text x="66" y="70" textAnchor="middle" className="fill-ink text-[30px] font-bold tabular">
        {left}
      </text>
      <text x="66" y="90" textAnchor="middle" className="fill-ink-soft text-[12px]">
        {left ? 'left today' : 'done'}
      </text>
    </svg>
  )
}

function WeekChart({ perDay }: { perDay: { day: string; n: number }[] }) {
  const max = Math.max(1, ...perDay.map((d) => d.n))
  return (
    <figure className="m-0">
      <figcaption className="mb-2 text-[15px] text-ink-soft">Last 7 days</figcaption>
      <div className="flex h-[72px] items-end gap-2" role="img" aria-label={`Cards answered per day: ${perDay.map((d) => d.n).join(', ')}`}>
        {perDay.map((d, i) => (
          <span
            key={d.day}
            className="flex-1 rounded-t-md rounded-b-sm"
            style={{
              height: d.n === 0 ? '4px' : `${Math.max(8, (d.n / max) * 100)}%`,
              background:
                d.n === 0
                  ? 'rgb(237 237 216 / 0.12)'
                  : i === perDay.length - 1
                    ? 'linear-gradient(to top, color-mix(in srgb, var(--color-kw) 35%, transparent), var(--color-kw))'
                    : 'linear-gradient(to top, color-mix(in srgb, var(--color-eg) 35%, transparent), var(--color-eg))',
            }}
          />
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[12px] text-ink-soft" aria-hidden="true">
        {perDay.map((d) => (
          <span key={d.day} className="flex-1 text-center">
            {shortDay.format(new Date(`${d.day}T12:00`))}
          </span>
        ))}
      </div>
    </figure>
  )
}

interface PanelInfo {
  left: number
  doneToday: number
  dueReviews: number
  newLeft: number
  limit: number
  introducedToday: number
  locked: boolean
  catchUp: boolean
  waitingForSync: boolean
  perDay: { day: string; n: number }[]
}

function gateMessage(p: PanelInfo) {
  if (p.catchUp) return `${nf.format(p.dueReviews)} reviews are waiting. Take them in chunks of 20 or 30; new cards come back once they're done.`
  if (p.locked) return `Finish your ${p.dueReviews} ${p.dueReviews === 1 ? 'review' : 'reviews'} to unlock today's new cards.`
  if (p.waitingForSync && p.introducedToday < p.limit)
    return 'New cards wait until this device has synced, so your other devices count too. Reviews work offline.'
  if (p.newLeft > 0) return `New cards unlocked: ${p.newLeft} ready.`
  if (p.introducedToday >= p.limit) return `You've had today's ${p.limit} new cards. More tomorrow.`
  return 'No new cards left in your lists.'
}

function TodayColumn({ info, now, open, onToggle }: { info: PanelInfo; now: Date; open: boolean; onToggle: () => void }) {
  const unlocked = !info.locked && info.newLeft > 0
  const toggle = (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="today-body"
      aria-label={open ? 'Hide today panel' : 'Show today panel'}
      title={open ? 'Hide' : 'Show today'}
      className="btn-glass grid size-11 shrink-0 place-items-center rounded-[12px]"
    >
      <Icon name={open ? 'next' : 'prev'} size={18} />
    </button>
  )
  return (
    <aside
      aria-label="Today's progress"
      className={`shrink-0 overflow-hidden border-t border-line transition-[width] duration-300 ease-sig lg:border-t-0 lg:border-l ${open ? 'lg:w-[300px]' : 'lg:w-[68px]'}`}
    >
      {open ? (
        <motion.div
          id="today-body"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.25 }}
          className="flex flex-col gap-6 p-6 lg:w-[300px]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p lang="ar" dir="rtl" className="m-0 text-left font-ar text-[22px]">
                {greeting(now)}
              </p>
              <p className="m-0 text-ink-soft">{dayFmt.format(now)}</p>
            </div>
            {toggle}
          </div>
          <div className="flex items-center gap-5 lg:flex-col lg:items-start">
            <ProgressRing left={info.left} total={info.left + info.doneToday} />
            <dl className="m-0 grid gap-2 tabular">
              <div>
                <dt className="sr-only">Reviews due</dt>
                <dd className="m-0">
                  <strong className="text-[22px]">{nf.format(info.dueReviews)}</strong> reviews due
                </dd>
              </div>
              <div>
                <dt className="sr-only">New cards</dt>
                <dd className="m-0">
                  <strong className="text-[22px]">{info.newLeft}</strong> new cards
                </dd>
              </div>
              <div>
                <dt className="sr-only">Answered today</dt>
                <dd className="m-0 text-ink-soft">{nf.format(info.doneToday)} answered today</dd>
              </div>
            </dl>
          </div>
          <motion.p
            layout
            aria-live="polite"
            className={`m-0 flex items-start gap-2.5 rounded-[14px] border border-line p-3.5 text-[15px] ${unlocked ? 'seg-on' : 'bg-ink/5'}`}
          >
            <Icon name={unlocked ? 'unlock' : 'lock'} size={18} className="mt-0.5 shrink-0" />
            {gateMessage(info)}
          </motion.p>
          <WeekChart perDay={info.perDay} />
        </motion.div>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3 lg:flex-col lg:px-3 lg:py-6">
          {toggle}
          <span className="text-[15px] text-ink-soft tabular lg:[writing-mode:vertical-rl]">Today · {info.left} left</span>
        </div>
      )}
    </aside>
  )
}

/* ---------- Dialect on/off under the card (same as Settings → Dialect) ---------- */
function DialectToggles() {
  const { settings, update } = useSettings()
  const on = { eg: settings.practice !== 'kw', kw: settings.practice !== 'eg' }
  function flip(s: Side) {
    const next = { ...on, [s]: !on[s] }
    if (!next.eg && !next.kw) return
    update('practice', next.eg && next.kw ? 'both' : next.eg ? 'eg' : 'kw')
  }
  return (
    <div className="mt-4 flex justify-center gap-2" role="group" aria-label="Dialects to practise">
      {(['eg', 'kw'] as const).map((s) => {
        const last = on[s] && !on[s === 'eg' ? 'kw' : 'eg']
        const tone = s === 'eg' ? 'border-eg/50 bg-eg/15 text-eg' : 'border-kw/50 bg-kw/15 text-kw'
        return (
          <button
            key={s}
            type="button"
            aria-pressed={on[s]}
            aria-disabled={last || undefined}
            title={last ? 'Keep at least one dialect on' : undefined}
            onClick={() => flip(s)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] font-bold transition-[background-color,border-color,color] duration-150 ${on[s] ? tone : 'border-line text-ink-soft hover:text-ink'} ${last ? 'cursor-default' : ''}`}
          >
            <span className={`size-2.5 rounded-full ${on[s] ? 'bg-current shadow-[0_0_8px_currentColor]' : 'border border-current'}`} aria-hidden="true" />
            {sideName[s]}
          </button>
        )
      })}
    </div>
  )
}

/** The dialects to show for this card: the chosen ones that the card has, or whatever it has. */
function sidesFor(card: DemoCard, chosen: Side[]): Side[] {
  const has = (s: Side) => Boolean(card[s].ar)
  const shown = chosen.filter(has)
  return shown.length ? shown : (['eg', 'kw'] as const).filter(has)
}

/* ---------- Study card ---------- */
function CardFace({ card, revealed, recognition }: { card: DemoCard; revealed: boolean; recognition: boolean }) {
  const { settings } = useSettings()
  const sides = sidesFor(card, useSides())
  const [voice, setVoice] = useState<string | null>(null)
  const showPic = settings.pictures && card.pic
  const same = card.eg.ar === card.kw.ar && sides.length === 2
  const hint = recognition ? 'What does it mean?' : sides.length === 2 ? 'Say it in Egyptian, then in Kuwaiti' : `Say it in ${sideName[sides[0]]}`

  const english = (
    <>
      {showPic && (!recognition || revealed) ? <Pictogram id={card.pic!} /> : null}
      <h2 className="m-0 mt-1 text-[26px] leading-tight font-bold">{card.en}</h2>
    </>
  )
  const arabic = (
    <div className={`grid w-full gap-2 ${sides.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {sides.map((s) => (
        <ArabicPanel key={s} card={card} side={s} compact={sides.length === 2} onVoice={setVoice} />
      ))}
    </div>
  )

  return (
    <div className="flex flex-col items-center px-4 pt-4 pb-5 text-center">
      {recognition ? arabic : english}
      {!revealed ? <p className="m-0 mt-2 text-[15px] text-ink-soft">{hint}</p> : null}
      <AnimatePresence initial={false}>
        {revealed ? (
          <motion.div
            key="back"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="mt-3 flex w-full flex-col items-center gap-1.5"
          >
            {same ? <p className="m-0 text-[13px] text-ink-soft">Same spelling in both</p> : null}
            {recognition ? english : arabic}
            {card.mine ? (
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[13px] text-ink-soft">Your recording</span>
                <PlayButton form={card.eg} side="mine" text={card.mine} onVoice={setVoice} />
              </div>
            ) : null}
            {voice ? <p className="m-0 text-[13px] text-ink-soft">Voice: {voice}</p> : null}
            {card.note ? <p className="m-0 max-w-[48ch] text-[15px] text-ink-soft">{card.note}</p> : null}
            {settings.msa && card.msa.ar ? (
              <p className="m-0 mt-2 w-full border-t border-line pt-2 text-[15px] text-ink-soft">
                MSA{' '}
                <span lang="ar" dir="rtl" className="font-ar text-[19px] text-ink">
                  {card.msa.ar}
                </span>{' '}
                <Translit text={card.msa.tr} variety="msa" />
              </p>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function kindOf(c: StudyCard) {
  return c.state === 0 ? 'New card' : c.state === 2 ? 'Review' : 'Learning'
}

/** Small stable number per card, so "Mixed" direction doesn't flip while you look at a card. */
function mixSeed(c: StudyCard) {
  let h = c.fsrs?.reps ?? 0
  for (const ch of c.id) h += ch.charCodeAt(0)
  return h
}

const keyOf = (c: StudyCard) => `${c.id}:${c.fsrs?.reps ?? 0}`

function Medallion({ size }: { size: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.svg
      viewBox="-50 -50 100 100"
      className={size}
      aria-hidden="true"
      initial={reduce ? false : { rotate: -30, scale: 0.4, opacity: 0 }}
      animate={{ rotate: 0, scale: 1, opacity: 1 }}
      transition={{ duration: 0.8, ease: EASE }}
    >
      <g fill="none" strokeWidth="2.4">
        <rect x="-26" y="-26" width="52" height="52" stroke="var(--color-eg)" />
        <rect x="-26" y="-26" width="52" height="52" transform="rotate(45)" stroke="var(--color-kw)" />
      </g>
    </motion.svg>
  )
}

/* ---------- Screen ---------- */
export default function Today() {
  const { settings, update } = useSettings()
  const st = useStudy()
  const sides = useSides()
  const [revealed, setRevealed] = useState(false)
  const [exitDir, setExitDir] = useState<1 | -1>(1)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [sched, setSched] = useState<Scheduler | null>(null)
  const [unlockSeen, setUnlockSeen] = useState(false)
  const hadReviews = useRef(false)
  /** Mini-lesson progress of the new card on screen */
  const [lesson, setLesson] = useState<{ id: string; step: LessonStep }>({ id: '', step: 'see' })
  /** Cards picked wrongly in their lesson: shown once more this session, as practice only */
  const [repeats, setRepeats] = useState<Repeat[]>([])

  useEffect(() => {
    void getScheduler().then(setSched)
  }, [])

  const { queue, current: next, now, refresh } = st
  if (queue.dueReviewCount > 0) hadReviews.current = true

  // while an answer is being saved, hide the old card so it doesn't flash back
  const queued = next && keyOf(next) !== leaving ? next : undefined
  const repeat = dueRepeat(repeats, !next)
  const repeatCard = repeat ? st.studyCards.find((c) => c.id === repeat.cardId && c.state !== 0) : undefined
  const current = repeatCard ?? queued
  const practice = Boolean(repeatCard)
  const left = queue.learning.length + queue.reviews.length + queue.newCards.length
  // A new card is taught in three steps; the last one is the normal card
  const step: LessonStep = current?.state === 0 && lesson.id === current.id ? lesson.step : current?.state === 0 ? 'see' : 'say'
  const inLesson = current?.state === 0
  // reward moment: reviews were blocking new cards in this session and are now done
  const showUnlock = Boolean(current && current.state === 0 && hadReviews.current && !unlockSeen)

  const view = useMemo(() => (current ? cardView(current.note) : null), [current])
  const recognition = current ? settings.direction === 'ar-en' || (settings.direction === 'mixed' && !inLesson && mixSeed(current) % 2 === 1) : false
  const due = useMemo(() => (sched && current ? previewDue(sched, current.fsrs, now) : null), [sched, current, now])

  // A new card counts toward today's limit the moment it is shown
  const currentKey = current ? (practice ? `repeat:${current.id}` : keyOf(current)) : null
  const currentId = current?.id
  const currentIsNew = current?.state === 0
  useEffect(() => {
    if (currentId && currentIsNew && !showUnlock) void markShown(currentId, new Date(), settings.dayStartHour)
  }, [currentId, currentIsNew, showUnlock, settings.dayStartHour])

  useEffect(() => {
    setRevealed(false)
  }, [currentKey])

  const autoplay = useCallback(
    async (c: DemoCard) => {
      for (const s of sidesFor(c, sides)) {
        await speak(c[s].say || c[s].ar, s === 'kw' ? 'ar-KW' : 'ar-EG', settings.voice, true)
      }
    },
    [sides, settings.voice],
  )

  const reveal = useCallback(() => {
    if (!view || revealed || showUnlock || step !== 'say') return
    setRevealed(true)
    if (settings.autoplay && !recognition) void autoplay(view)
  }, [view, revealed, showUnlock, step, settings.autoplay, recognition, autoplay])

  const rate = useCallback(
    async (g: Grade) => {
      if (!current || !revealed || practice) return
      if ('speechSynthesis' in window) speechSynthesis.cancel()
      setExitDir(g === 1 ? -1 : 1)
      setLeaving(keyOf(current))
      setRevealed(false)
      setRepeats((list) => stepRepeats(list, current.id))
      await rateCard(current.id, g, new Date(), settings.dayStartHour)
      refresh()
    },
    [current, revealed, practice, settings.dayStartHour, refresh],
  )

  /** Practice showing of a card you picked wrongly: nothing is saved, its schedule stays as it is */
  const finishPractice = useCallback(() => {
    if (!current || !practice || !revealed) return
    if ('speechSynthesis' in window) speechSynthesis.cancel()
    setExitDir(1)
    setRevealed(false)
    setRepeats((list) => list.filter((r) => r.cardId !== current.id))
    refresh()
  }, [current, practice, revealed, refresh])

  const goTo = useCallback(
    (to: LessonStep) => {
      if (!currentId) return
      if ('speechSynthesis' in window) speechSynthesis.cancel()
      setLesson({ id: currentId, step: to })
    },
    [currentId],
  )

  // Step 1 of a mini-lesson plays the word
  useEffect(() => {
    if (view && inLesson && step === 'see' && settings.autoplay && !showUnlock) void autoplay(view)
  }, [currentKey, inLesson, step, settings.autoplay, showUnlock]) // eslint-disable-line react-hooks/exhaustive-deps

  // Recognition cards play their audio on the front
  useEffect(() => {
    if (view && recognition && step === 'say' && settings.autoplay && !showUnlock) void autoplay(view)
  }, [currentKey, recognition, step, settings.autoplay, showUnlock]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, button, a, [role=radiogroup], [role=switch]')) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (showUnlock) setUnlockSeen(true)
        else if (step === 'see') goTo('pick')
        else if (practice && revealed) finishPractice()
        else reveal()
      } else if (['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as Grade)
      else if (e.key.toLowerCase() === 'p' && view) void autoplay(view)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [reveal, rate, autoplay, view, showUnlock, step, goTo, practice, revealed, finishPractice])

  if (!st.ready) {
    return (
      <div className="grid min-h-full place-items-center p-8 text-ink-soft" aria-live="polite">
        Loading your cards…
      </div>
    )
  }

  const info: PanelInfo = {
    left,
    doneToday: st.doneToday,
    dueReviews: queue.dueReviewCount,
    newLeft: queue.newCards.length,
    limit: queue.limit,
    introducedToday: queue.introducedToday,
    locked: queue.locked,
    catchUp: queue.catchUp,
    waitingForSync: queue.waitingForSync,
    perDay: st.perDay,
  }
  const total = left + st.doneToday
  const waitMin = queue.nextLearningAt ? Math.max(1, Math.ceil((queue.nextLearningAt.getTime() - now.getTime()) / 60_000)) : null

  return (
    <div className="flex min-h-full flex-col lg:h-full lg:flex-row">
      <section className="flex min-w-0 flex-1 flex-col items-center justify-center px-4 py-6 sm:px-8 lg:py-10" aria-label="Study">
        <div className="w-full max-w-[520px]">
          <div className="flex items-center justify-between text-[15px] text-ink-soft">
            <span>{current && !showUnlock ? (practice ? 'Once more' : kindOf(current)) : 'Today'}</span>
            <span className="tabular">{left} left</span>
          </div>
          <div className="mt-2 mb-4 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, var(--color-eg), var(--color-kw))', boxShadow: '0 0 12px var(--glow-eg)', originX: 0 }}
              initial={false}
              animate={{ scaleX: total ? st.doneToday / total : 1 }}
              transition={{ duration: 0.4, ease: EASE }}
            />
          </div>

          {inLesson && !showUnlock ? <LessonSteps step={step} /> : null}

          <AnimatePresence mode="popLayout" initial={false} custom={exitDir}>
            {showUnlock ? (
              <motion.div
                key="unlock"
                className="glass-card relative flex flex-col items-center overflow-hidden rounded-[22px] px-6 py-10 text-center"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <Medallion size="size-28" />
                <h2 className="m-0 mt-4 text-[26px] font-bold">Reviews done</h2>
                <p className="m-0 mt-1 text-ink-soft">
                  {queue.newCards.length} new {queue.newCards.length === 1 ? 'card is' : 'cards are'} unlocked.
                </p>
                <button type="button" onClick={() => setUnlockSeen(true)} className="btn-primary mt-6 min-h-12 rounded-[14px] px-6 font-bold">
                  Start new cards
                </button>
              </motion.div>
            ) : current && view ? (
              <motion.article
                key={currentKey}
                custom={exitDir}
                className={`glass-card relative overflow-hidden rounded-[22px] ${step === 'say' && !revealed ? 'cursor-pointer' : ''}`}
                onClick={reveal}
                variants={cardMotion}
                initial="enter"
                animate="center"
                exit="exit"
                aria-label={revealed || step !== 'say' ? undefined : 'Card. Press space or click to show the answer.'}
              >
                <div className="flex" aria-hidden="true">
                  {sidesFor(view, sides).map((s) => (
                    <div key={s} className={`band-${s} h-3 flex-1`} />
                  ))}
                </div>
                {step === 'see' ? (
                  <SeeStep card={view} sides={sidesFor(view, sides)} />
                ) : step === 'pick' ? (
                  <PickStep
                    key={current.id}
                    card={view}
                    note={current.note}
                    notes={st.notes}
                    sides={sidesFor(view, sides)}
                    onPicked={(right) => {
                      if (!right) setRepeats((list) => [...list.filter((r) => r.cardId !== current.id), { cardId: current.id, after: -1 }])
                    }}
                    onNext={() => goTo('say')}
                  />
                ) : (
                  <CardFace card={view} revealed={revealed} recognition={recognition} />
                )}
              </motion.article>
            ) : next || repeatCard ? null : (
              <motion.div
                key="done"
                className="glass-card relative flex flex-col items-center overflow-hidden rounded-[22px] px-6 py-10 text-center"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                {st.empty ? (
                  <>
                    <h2 className="m-0 text-[24px] font-bold">No cards yet</h2>
                    <p className="m-0 mt-1 text-ink-soft">The word lists didn't load. Reload the page to try again.</p>
                  </>
                ) : queue.waitingForSync && queue.introducedToday < queue.limit ? (
                  <>
                    <h2 className="m-0 text-[24px] font-bold">Waiting for sync</h2>
                    <p className="m-0 mt-1 text-ink-soft">
                      Your reviews are done. Today's new cards appear as soon as this device has synced, so the 10-a-day limit counts all your devices. Check
                      your internet connection.
                    </p>
                  </>
                ) : waitMin !== null && waitMin <= 60 ? (
                  <>
                    <h2 className="m-0 text-[24px] font-bold">Nearly done</h2>
                    <p className="m-0 mt-1 text-ink-soft">
                      Cards you're still learning come back in {waitMin} {waitMin === 1 ? 'minute' : 'minutes'}. Leave this page open or come back then.
                    </p>
                  </>
                ) : (
                  <>
                    <Medallion size="size-24" />
                    <h2 className="m-0 mt-4 text-[26px] font-bold">All done for today</h2>
                    <p className="m-0 mt-1 text-ink-soft">
                      {st.doneToday ? `You answered ${nf.format(st.doneToday)} ${st.doneToday === 1 ? 'card' : 'cards'} today. ` : ''}See you tomorrow.
                    </p>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {current && view && !showUnlock && step === 'see' ? (
            <button
              type="button"
              onClick={() => goTo('pick')}
              className="btn-primary mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-[14px] text-[17px] font-bold"
            >
              Next
              <kbd className="hidden rounded border border-current/35 px-1.5 text-[11px] font-semibold opacity-75 sm:inline">space</kbd>
            </button>
          ) : null}
          {current && view && !showUnlock && step === 'say' ? (
            revealed && practice ? (
              <button type="button" onClick={finishPractice} className="btn-primary mt-3 min-h-14 w-full rounded-[14px] text-[17px] font-bold">
                Continue
              </button>
            ) : revealed ? (
              <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="How well did you know it?">
                {ratings.map(({ r, label }) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => void rate(r)}
                    className={`btn-glass flex min-h-15 flex-col items-center justify-center rounded-[14px] px-1 font-bold ${r === 1 ? 'text-kw' : ''}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {label}
                      <kbd className="hidden rounded border border-current/35 px-1 text-[11px] font-semibold opacity-75 sm:inline">{r}</kbd>
                    </span>
                    <span className="text-[12px] font-normal text-ink-soft tabular">{due ? formatInterval(due[r].getTime() - now.getTime()) : ' '}</span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={reveal}
                className="btn-primary mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-[14px] text-[17px] font-bold"
              >
                Show answer
                <kbd className="hidden rounded border border-current/35 px-1.5 text-[11px] font-semibold opacity-75 sm:inline">space</kbd>
              </button>
            )
          ) : null}

          <DialectToggles />
        </div>
      </section>

      <TodayColumn info={info} now={now} open={settings.todayPanel} onToggle={() => update('todayPanel', !settings.todayPanel)} />
    </div>
  )
}
