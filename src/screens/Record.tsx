import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Translit } from '../components/card'
import { Icon, PageHeader, Segmented } from '../components/ui'
import { themes, words } from '../data/words'

export default function Record() {
  const reduce = useReducedMotion()
  const [dialect, setDialect] = useState<'eg' | 'kw'>('eg')
  const [theme, setTheme] = useState(themes[0]?.slug ?? '')
  const [i, setI] = useState(0)
  const [recording, setRecording] = useState(false)
  const list = words.filter((w) => w.theme === theme && w.priority === 1)
  const w = list[i % Math.max(1, list.length)]
  const color = dialect === 'eg' ? 'var(--color-eg)' : 'var(--color-kw)'

  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-8">
      <PageHeader
        title="Record"
        intro="Hand the screen to a family member or friend. They say each phrase the way they really say it, and it plays back so you can redo it."
      />

      <div className="glass mb-5 flex flex-col gap-3 rounded-[22px] p-4 sm:flex-row sm:items-center">
        <Segmented
          label="Dialect to record"
          value={dialect}
          onChange={(v) => {
            setDialect(v)
            setI(0)
          }}
          options={[
            { value: 'eg', label: 'Egyptian' },
            { value: 'kw', label: 'Kuwaiti' },
          ]}
        />
        <label className="sm:ml-auto">
          <span className="sr-only">Theme</span>
          <select
            name="theme"
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value)
              setI(0)
            }}
            className="field min-h-11 rounded-[12px] px-3"
          >
            {themes.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {w ? (
        <section
          className="glass-card relative flex flex-col items-center overflow-hidden rounded-[22px] px-6 pt-8 pb-8 text-center"
          aria-label="Phrase to record"
        >
          <p className="m-0 text-[15px] text-ink-soft tabular">
            {(i % list.length) + 1} of {list.length} without audio
          </p>
          <p
            lang="ar"
            dir="rtl"
            className="m-0 mt-2 font-ar text-[56px] leading-[1.6]"
            style={{ textShadow: `0 0 28px color-mix(in srgb, ${color} 35%, transparent)` }}
          >
            {dialect === 'eg' ? w.eg_ar : w.kw_ar}
          </p>
          <Translit text={dialect === 'eg' ? w.eg_tr : w.kw_tr} variety={dialect} className="text-[22px]" />
          <p className="m-0 mt-1 text-ink-soft">{w.en}</p>

          <div className="mt-8 flex h-10 items-center gap-1" aria-hidden="true">
            {Array.from({ length: 24 }, (_, k) => (
              <motion.span
                key={k}
                className="w-1.5 rounded-full"
                style={{ background: color, opacity: recording ? 1 : 0.25 }}
                animate={recording && !reduce ? { height: [6, 8 + ((k * 7) % 28), 6] } : { height: 6 }}
                transition={recording ? { duration: 0.6 + (k % 5) * 0.08, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
              />
            ))}
          </div>

          <div className="mt-6 flex items-center gap-4">
            <button
              type="button"
              aria-label="Previous phrase"
              onClick={() => setI((n) => Math.max(0, n - 1))}
              className="btn-glass grid size-12 place-items-center rounded-full"
            >
              <Icon name="prev" />
            </button>
            <button
              type="button"
              onClick={() => setRecording((r) => !r)}
              aria-pressed={recording}
              className="grid size-20 place-items-center rounded-full text-on-eg"
              style={{ background: color, boxShadow: `0 0 0 8px color-mix(in srgb, ${color} 18%, transparent), 0 12px 40px -8px ${color}` }}
            >
              <Icon name={recording ? 'stop' : 'mic'} size={30} />
              <span className="sr-only">{recording ? 'Stop recording' : 'Start recording'}</span>
            </button>
            <button
              type="button"
              aria-label="Next phrase"
              onClick={() => {
                setRecording(false)
                setI((n) => n + 1)
              }}
              className="btn-glass grid size-12 place-items-center rounded-full"
            >
              <Icon name="next" />
            </button>
          </div>
          <p className="m-0 mt-4 text-[15px] text-ink-soft" aria-live="polite">
            {recording ? 'Recording… tap to stop' : 'Tap the microphone and speak'}
          </p>
        </section>
      ) : null}
    </div>
  )
}
