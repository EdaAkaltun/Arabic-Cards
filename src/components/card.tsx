import { useState } from 'react'
import { Icon } from './ui'
import type { DemoCard, Form } from '../data/demo'
import { pictogramUrl } from '../data/demo'
import { useSettings } from '../lib/settings'
import { friendlyTranslit, translitParts } from '../lib/translit'
import { speak } from '../lib/voice'

export type Side = 'eg' | 'kw'
export const sideName: Record<Side, string> = { eg: 'Egyptian', kw: 'Kuwaiti' }

export function Translit({ text, variety, className = '' }: { text: string; variety: Side | 'msa'; className?: string }) {
  const { settings } = useSettings()
  const shown = settings.translitStyle === 'friendly' ? friendlyTranslit(text, variety) : text
  return (
    <span className={className} translate="no">
      {translitParts(shown).map((p, i) =>
        p.digit ? (
          <span key={i} className="num-letter">
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </span>
  )
}

export function Pictogram({ id, size = 76 }: { id: number; size?: number }) {
  return <img src={pictogramUrl(id)} alt="" width={size} height={size} className="pictogram block" loading="lazy" decoding="async" />
}

export function useSides(): Side[] {
  const { settings } = useSettings()
  return settings.practice === 'both' ? ['eg', 'kw'] : [settings.practice]
}

/** What a play button plays: a dialect voice, or your own recording */
type PlaySource = Side | 'mine'

/** Plays one side (or your recording); reports which voice spoke */
export function PlayButton({
  form,
  side,
  onVoice,
  label,
  text,
}: {
  form: Form
  side: PlaySource
  onVoice?: (name: string | null) => void
  label?: string
  text?: string
}) {
  const { settings } = useSettings()
  const [playing, setPlaying] = useState(false)
  async function play() {
    setPlaying(true)
    // Design phase: "mine" uses the Egyptian voice as a stand-in. Real recordings arrive with Record (Phase 4).
    const name = await speak(form.say || form.ar, side === 'kw' ? 'ar-KW' : 'ar-EG', settings.voice)
    setPlaying(false)
    onVoice?.(side === 'mine' ? 'your recording' : name)
  }
  const color = side === 'eg' ? 'text-eg bg-eg/12' : side === 'kw' ? 'text-kw bg-kw/12' : 'text-ink bg-ink/8 ring-1 ring-inset ring-ink/25'
  const aria = label ?? (side === 'mine' ? 'Play your recording' : `Play ${sideName[side]}`)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        void play()
      }}
      aria-label={aria}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-bold transition-[filter] duration-150 hover:brightness-125 ${color}`}
    >
      {side === 'mine' && !playing ? (
        <Icon name="mic" size={16} />
      ) : (
        <span className="flex h-4 items-center gap-[3px]" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <i
              key={i}
              className={`block w-[3px] rounded bg-current ${playing ? 'animate-[wave_700ms_ease-in-out_infinite_alternate]' : 'h-1.5'}`}
              style={playing ? { animationDelay: `${-i * 170}ms` } : undefined}
            />
          ))}
        </span>
      )}
      {text ?? (side === 'mine' ? 'Mine' : 'Play')}
    </button>
  )
}

/** One dialect panel: label, Arabic, transliteration, play */
export function ArabicPanel({ card, side, compact = false, onVoice }: { card: DemoCard; side: Side; compact?: boolean; onVoice?: (n: string | null) => void }) {
  const { settings } = useSettings()
  const f = card[side]
  const text = (settings.vowelMarks && (f.vow || f.say)) || f.ar
  const tone = side === 'eg' ? 'border-eg/25 bg-eg/10' : 'border-kw/25 bg-kw/10'
  const chip = side === 'eg' ? 'bg-eg/15 text-eg' : 'bg-kw/15 text-kw'
  return (
    <div className={`flex min-w-0 flex-col items-center rounded-[14px] border px-3 pt-2 pb-3 ${tone}`}>
      <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${chip}`}>{sideName[side]}</span>
      <p
        lang="ar"
        dir="rtl"
        className={`m-0 font-ar leading-[1.7] break-words ${compact ? 'text-[32px]' : 'text-[36px]'}`}
        style={{ textShadow: `0 0 24px color-mix(in srgb, var(--color-${side}) 35%, transparent)` }}
      >
        {text}
      </p>
      {settings.showTranslit ? <Translit text={f.tr} variety={side} className="text-[17px]" /> : null}
      <div className="mt-2">
        <PlayButton form={f} side={side} onVoice={onVoice} />
      </div>
    </div>
  )
}
