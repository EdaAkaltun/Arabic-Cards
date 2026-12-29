import { useDeferredValue, useMemo, useState } from 'react'
import { PlayButton, Translit, useSides, sideName } from '../components/card'
import { Icon, PageHeader } from '../components/ui'
import { demoRecordings } from '../data/demo'
import { themes, words } from '../data/words'

const PAGE = 60
const typeName = { w: 'Word', p: 'Phrase', v: 'Verb' } as const
const nf = new Intl.NumberFormat()

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-10 rounded-full border px-3.5 text-[14px] transition-[background-color,border-color,color] duration-150 ${on ? 'seg-on font-bold' : 'border-line text-ink-soft hover:border-ink/30 hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

export default function Browse() {
  const sides = useSides()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [showThemes, setShowThemes] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const q = useDeferredValue(query.trim().toLowerCase())

  function toggleTheme(slug: string) {
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(slug)) n.delete(slug)
      else n.add(slug)
      return n
    })
    setShown(PAGE)
  }

  const results = useMemo(
    () =>
      words.filter(
        (w) => (picked.size === 0 || picked.has(w.theme)) && (!q || [w.en, w.eg_ar, w.eg_tr, w.kw_ar, w.kw_tr].some((f) => f.toLowerCase().includes(q))),
      ),
    [q, picked],
  )

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-8">
      <PageHeader title="Browse" intro="Search in English, Arabic or transliteration. Edit a card to match how your family and friends say it." />

      <div className="glass flex flex-col gap-4 rounded-[22px] p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search</span>
            <Icon name="browse" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setShown(PAGE)
              }}
              placeholder="water, مية, mayya…"
              autoComplete="off"
              spellCheck={false}
              className="field min-h-12 w-full rounded-[12px] pr-3 pl-10"
            />
          </label>
          <button
            type="button"
            onClick={() => setShowThemes((v) => !v)}
            aria-expanded={showThemes}
            aria-controls="theme-chips"
            className={`btn-glass inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-[12px] px-4 font-bold ${picked.size ? 'text-eg' : ''}`}
          >
            {picked.size ? `Themes · ${picked.size} on` : 'All themes'}
            <Icon name="next" size={16} className={`transition-transform duration-200 ease-sig ${showThemes ? '-rotate-90' : 'rotate-90'}`} />
          </button>
        </div>
        {showThemes ? (
          <div id="theme-chips" className="flex flex-wrap gap-2" role="group" aria-label="Themes">
            <Chip
              on={picked.size === 0}
              onClick={() => {
                setPicked(new Set())
                setShown(PAGE)
              }}
            >
              All themes
            </Chip>
            {themes.map((t) => (
              <Chip key={t.slug} on={picked.has(t.slug)} onClick={() => toggleTheme(t.slug)}>
                {t.label}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      <p className="m-0 mt-5 mb-3 text-[15px] text-ink-soft tabular" aria-live="polite">
        {nf.format(results.length)} cards
      </p>

      {results.length === 0 ? (
        <div className="glass rounded-[22px] p-8 text-center">
          <p className="m-0 font-bold">No cards match{query ? ` “${query}”` : ''}.</p>
          <p className="m-0 mt-1 text-ink-soft">Try fewer letters or other themes, or add it yourself with Quick add.</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {results.slice(0, shown).map((w) => (
            <li
              key={w.id}
              className="row-cv glass grid items-center gap-x-5 gap-y-3 rounded-[16px] px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)_152px]"
            >
              <div className="min-w-0">
                <p className="m-0 font-bold">{w.en}</p>
                <p className="m-0 text-[13px] text-ink-soft">
                  {w.themeLabel} · {typeName[w.type]}
                </p>
              </div>
              <div className={`grid min-w-0 gap-4 ${sides.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {sides.map((s) => {
                  const ar = s === 'eg' ? w.eg_ar : w.kw_ar
                  const tr = s === 'eg' ? w.eg_tr : w.kw_tr
                  return (
                    <div key={s} className="flex min-w-0 flex-col items-start gap-1">
                      <span className="sr-only">{sideName[s]}: </span>
                      <p lang="ar" dir="rtl" className={`m-0 font-ar text-[24px] leading-[1.6] ${s === 'eg' ? 'text-eg' : 'text-kw'}`}>
                        {ar}
                      </p>
                      <Translit text={tr} variety={s} className="text-[15px] text-ink-soft" />
                      <div className="mt-1">
                        <PlayButton form={{ ar, tr, say: '' }} side={s} label={`Play ${sideName[s]}: ${w.en}`} />
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center gap-2 justify-self-end">
                {demoRecordings.has(w.id) ? (
                  <PlayButton form={{ ar: w.eg_ar, tr: w.eg_tr, say: '' }} side="mine" label={`Play your recording: ${w.en}`} />
                ) : null}
                <button type="button" aria-label={`Edit ${w.en}`} className="btn-glass grid size-11 place-items-center rounded-[12px]">
                  <Icon name="edit" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {shown < results.length ? (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn-glass mx-auto mt-4 block min-h-12 rounded-[14px] px-6 font-bold">
          Show {Math.min(PAGE, results.length - shown)} more
        </button>
      ) : null}
    </div>
  )
}
