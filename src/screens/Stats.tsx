import { PageHeader, Panel } from '../components/ui'
import { themes, words } from '../data/words'

// Demo numbers for the design phase
const reviews30 = [18, 24, 20, 0, 31, 27, 22, 25, 19, 33, 28, 26, 0, 21, 30, 29, 24, 27, 35, 22, 26, 31, 0, 28, 25, 30, 33, 27, 36, 6]
const states = [
  { label: 'Learned', n: 214, color: 'var(--color-eg)' },
  { label: 'Learning', n: 38, color: 'color-mix(in srgb, var(--color-eg) 45%, var(--color-kw))' },
  { label: 'New', n: words.length - 252, color: 'rgb(237 237 216 / 0.18)' },
]
const nf = new Intl.NumberFormat()
const pf = new Intl.NumberFormat(undefined, { style: 'percent' })

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="glass rounded-[22px] p-5">
      <p className="m-0 text-[32px] leading-none font-bold tabular">{value}</p>
      <p className="m-0 mt-2 text-[15px] text-ink-soft">{label}</p>
    </div>
  )
}

export default function Stats() {
  const max = Math.max(...reviews30)
  const total = states.reduce((a, s) => a + s.n, 0)
  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-8 sm:px-8">
      <PageHeader title="Stats" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile value="27 / 30" label="days studied this month" />
        <Tile value={pf.format(0.91)} label="remembered correctly" />
        <Tile value={nf.format(214)} label="cards learned" />
        <Tile value="24" label="reviews a day, on average" />
      </div>

      <Panel title="Reviews, last 30 days" className="mt-5">
        <div className="flex h-40 items-end gap-1" role="img" aria-label={`Reviews per day over the last 30 days, up to ${max}`}>
          {reviews30.map((n, i) => (
            <span
              key={i}
              className="flex-1 rounded-t-[4px]"
              style={{
                height: `${Math.max(2, (n / max) * 100)}%`,
                background:
                  n === 0
                    ? 'rgb(237 237 216 / 0.12)'
                    : i === reviews30.length - 1
                      ? 'var(--color-kw)'
                      : 'linear-gradient(to top, color-mix(in srgb, var(--color-eg) 35%, transparent), var(--color-eg))',
              }}
            />
          ))}
        </div>
      </Panel>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Your cards">
          <div className="mt-2 flex h-4 overflow-hidden rounded-full" role="img" aria-label={states.map((s) => `${s.label} ${s.n}`).join(', ')}>
            {states.map((s) => (
              <span key={s.label} style={{ width: `${(s.n / total) * 100}%`, background: s.color }} />
            ))}
          </div>
          <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
            {states.map((s) => (
              <li key={s.label} className="flex items-center gap-3">
                <span className="size-3 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                <span className="flex-1">{s.label}</span>
                <span className="font-bold tabular">{nf.format(s.n)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="By theme">
          <ul className="m-0 mt-2 flex list-none flex-col gap-3 p-0">
            {themes.slice(0, 7).map((t, i) => {
              const count = words.filter((w) => w.theme === t.slug).length
              const learned = Math.round(count * [0.62, 0.48, 0.35, 0.22, 0.18, 0.1, 0.06][i])
              return (
                <li key={t.slug}>
                  <div className="flex justify-between text-[15px]">
                    <span>{t.label}</span>
                    <span className="text-ink-soft tabular">
                      {learned} / {count}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(learned / count) * 100}%`, background: 'linear-gradient(90deg, var(--color-eg), var(--color-kw))' }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
