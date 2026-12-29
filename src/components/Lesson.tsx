// Mini-lesson for a new card, steps 1 and 2: see & hear it, then pick the meaning.
// Step 3 (say it) is the normal study card on the Today screen.
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { DemoCard } from '../data/demo'
import { pickOptions } from '../lib/lesson'
import type { Note } from '../lib/notes'
import { useSettings } from '../lib/settings'
import { ArabicPanel, Pictogram, type Side } from './card'

const EASE = [0.22, 1, 0.36, 1] as const
export type LessonStep = 'see' | 'pick' | 'say'
const steps: { id: LessonStep; label: string }[] = [
  { id: 'see', label: 'See and hear' },
  { id: 'pick', label: 'Pick the meaning' },
  { id: 'say', label: 'Say it' },
]

export function LessonSteps({ step }: { step: LessonStep }) {
  const at = steps.findIndex((s) => s.id === step)
  return (
    <div className="mb-3 flex items-center gap-3">
      <div className="flex gap-1.5" aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s.id} className={`h-1.5 w-7 rounded-full transition-[background-color] duration-300 ${i <= at ? 'bg-eg' : 'bg-ink/15'}`} />
        ))}
      </div>
      <p className="m-0 text-[15px] text-ink-soft" aria-live="polite">
        <span className="sr-only">Step {at + 1} of 3: </span>
        {steps[at].label}
      </p>
    </div>
  )
}

function Panels({ card, sides }: { card: DemoCard; sides: Side[] }) {
  return (
    <div className={`grid w-full gap-2 ${sides.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {sides.map((s) => (
        <ArabicPanel key={s} card={card} side={s} compact={sides.length === 2} />
      ))}
    </div>
  )
}

const stepIn = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: EASE } }

export function SeeStep({ card, sides }: { card: DemoCard; sides: Side[] }) {
  const { settings } = useSettings()
  return (
    <motion.div {...stepIn} className="flex flex-col items-center gap-3 px-4 pt-4 pb-5 text-center">
      {settings.pictures && card.pic ? <Pictogram id={card.pic} size={96} /> : null}
      <Panels card={card} sides={sides} />
      <h2 className="m-0 text-[26px] leading-tight font-bold">{card.en}</h2>
      {card.note ? <p className="m-0 max-w-[48ch] text-[15px] text-ink-soft">{card.note}</p> : null}
    </motion.div>
  )
}

export function PickStep({
  card,
  note,
  notes,
  sides,
  onPicked,
  onNext,
}: {
  card: DemoCard
  note: Note
  notes: Note[]
  sides: Side[]
  onPicked: (right: boolean) => void
  onNext: () => void
}) {
  // Chosen once per card, so the options don't move while you're looking at them
  const [options] = useState(() => pickOptions(note, notes, sides))
  const [picked, setPicked] = useState<string | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  function pick(id: string) {
    if (picked) return
    setPicked(id)
    onPicked(id === note.id)
  }
  useEffect(() => {
    if (!picked) return
    nextRef.current?.focus({ preventScroll: true })
    nextRef.current?.scrollIntoView({ block: 'center' }) // clear of the tab bar on phones
  }, [picked])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      const o = options[Number(e.key) - 1]
      if (o) pick(o.id)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const right = picked === note.id
  return (
    <motion.div {...stepIn} className="flex flex-col items-center gap-3 px-4 pt-4 pb-5 text-center">
      <Panels card={card} sides={sides} />
      <div className="grid w-full gap-2" role="group" aria-label="What does it mean?">
        {options.map((o, i) => {
          const isAnswer = o.id === note.id
          const tone = !picked ? '' : isAnswer ? 'border-eg/60 bg-eg/15 text-eg' : o.id === picked ? 'border-kw/60 bg-kw/15 text-kw' : 'opacity-50'
          return (
            <button
              key={o.id}
              type="button"
              aria-disabled={picked ? true : undefined}
              onClick={() => pick(o.id)}
              className={`btn-glass flex min-h-12 items-center gap-3 rounded-[14px] px-4 py-2 text-left font-bold ${tone}`}
            >
              <kbd className="hidden rounded border border-current/35 px-1.5 text-[11px] font-semibold opacity-75 sm:inline">{i + 1}</kbd>
              {o.en}
            </button>
          )
        })}
      </div>
      <p className="m-0 min-h-6 text-[15px] text-ink-soft" aria-live="polite">
        {!picked ? 'What does it mean?' : right ? 'Correct.' : `It means “${card.en}”. You'll see this card once more today.`}
      </p>
      {picked ? (
        <button ref={nextRef} type="button" onClick={onNext} className="btn-primary min-h-14 w-full rounded-[14px] text-[17px] font-bold">
          Now say it
        </button>
      ) : null}
    </motion.div>
  )
}
