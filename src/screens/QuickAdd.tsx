import { useDeferredValue, useMemo, useState, type FormEvent } from 'react'
import { Translit } from '../components/card'
import { Icon, PageHeader, Panel, Segmented } from '../components/ui'
import { listRequest, parseList } from '../lib/listImport'

function OnePhrase() {
  const [dialect, setDialect] = useState<'eg' | 'kw'>('kw')
  const [status, setStatus] = useState('')

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const en = new FormData(e.currentTarget).get('en')
    setStatus(`Design preview: “${en}” would be added to My phrases.`)
  }

  return (
    <Panel>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="font-bold">English meaning</span>
          <input name="en" required autoComplete="off" placeholder="e.g. let's have lunch…" className="field min-h-12 rounded-[12px] px-3" />
        </label>
        <div className="flex flex-col gap-2">
          <span className="font-bold">Dialect</span>
          <Segmented
            label="Dialect"
            value={dialect}
            onChange={setDialect}
            options={[
              { value: 'eg', label: 'Egyptian' },
              { value: 'kw', label: 'Kuwaiti' },
            ]}
          />
        </div>
        <label className="flex flex-col gap-2">
          <span className="font-bold">Arabic</span>
          <input
            name="ar"
            lang="ar"
            dir="rtl"
            autoComplete="off"
            spellCheck={false}
            placeholder="خلنا نتغدى…"
            className="field min-h-14 rounded-[12px] px-3 font-ar text-[24px]"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-bold">Transliteration</span>
          <input name="tr" autoComplete="off" spellCheck={false} placeholder="e.g. khallna nitghadda…" className="field min-h-12 rounded-[12px] px-3" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-bold">
            Note <span className="font-normal text-ink-soft">(optional)</span>
          </span>
          <textarea name="notes" rows={2} autoComplete="off" placeholder="Who said it, when to use it…" className="field rounded-[12px] px-3 py-2" />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-glass inline-flex min-h-12 items-center gap-2 rounded-[14px] px-5 font-bold text-kw">
            <Icon name="mic" size={18} /> Record
          </button>
          <button type="submit" className="btn-primary min-h-12 rounded-[14px] px-6 font-bold">
            Add card
          </button>
        </div>
        <p aria-live="polite" className="m-0 text-[15px] text-ink-soft">
          {status}
        </p>
      </form>
    </Panel>
  )
}

function PasteList() {
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(20)
  const [copied, setCopied] = useState('')
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const deferred = useDeferredValue(text)
  const rows = useMemo(() => parseList(deferred), [deferred])
  const good = rows.filter((r) => r.problems.length === 0)

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(listRequest(topic, count))
      setCopied('Copied. Paste it into your chat app, then paste the answer below.')
    } catch {
      setCopied('Copying didn’t work. Select the text and copy it by hand.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Panel title="1. Get a list">
        <p className="m-0 mb-4 max-w-[60ch] text-[15px] text-ink-soft">Pick a topic and copy the request. It asks for exactly the format this screen reads.</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="font-bold">Topic</span>
            <input
              name="topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              autoComplete="off"
              placeholder="e.g. at the doctor, family dinner, taxi…"
              className="field min-h-12 rounded-[12px] px-3"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-bold">How many</span>
            <select name="count" value={count} onChange={(e) => setCount(Number(e.target.value))} className="field min-h-12 rounded-[12px] px-3">
              {[10, 20, 30, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void copyPrompt()} className="btn-primary min-h-12 rounded-[14px] px-5 font-bold">
            Copy the request
          </button>
        </div>
        <p aria-live="polite" className="m-0 mt-3 text-[15px] text-ink-soft">
          {copied}
        </p>
        <details className="mt-2 text-[15px]">
          <summary className="cursor-pointer text-ink-soft hover:text-ink">Show the request</summary>
          <pre className="mt-2 rounded-[12px] border border-line bg-ink/5 p-3 text-[13px] whitespace-pre-wrap">{listRequest(topic, count)}</pre>
        </details>
      </Panel>

      <Panel title="2. Paste the list">
        <label className="flex flex-col gap-2">
          <span className="text-[15px] text-ink-soft">One card per line: english | Egyptian Arabic | translit | Kuwaiti Arabic | translit | note</span>
          <textarea
            name="list"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setStatus('')
            }}
            rows={7}
            spellCheck={false}
            autoComplete="off"
            placeholder={'water | مية | mayya | ماي | maay |\nbread | عيش | 3eesh | خبز | khubiz | Kuwaiti 3eesh means rice…'}
            className="field rounded-[12px] px-3 py-2 font-[inherit] text-[15px] leading-relaxed"
          />
        </label>
      </Panel>

      {rows.length > 0 ? (
        <Panel title="3. Check and add">
          <p className="m-0 mb-4 text-[15px] text-ink-soft tabular" aria-live="polite">
            {good.length} of {rows.length} ready{rows.length > good.length ? `, ${rows.length - good.length} need fixing (they'll be skipped)` : ''}.
          </p>
          <ul className="m-0 flex max-h-[420px] list-none flex-col gap-2 overflow-y-auto p-0" style={{ overscrollBehavior: 'contain' }}>
            {rows.map((r) => (
              <li
                key={r.line}
                className={`grid gap-x-4 gap-y-1 rounded-[14px] border px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)] ${r.problems.length ? 'border-kw/50 bg-kw/8' : 'border-line bg-ink/4'}`}
              >
                <div className="min-w-0">
                  <p className="m-0 truncate font-bold">{r.en || '(no English)'}</p>
                  {r.problems.length ? (
                    <p className="m-0 text-[13px] text-kw">
                      Line {r.line}: {r.problems.join(', ')}
                    </p>
                  ) : r.notes ? (
                    <p className="m-0 truncate text-[13px] text-ink-soft">{r.notes}</p>
                  ) : null}
                </div>
                {(['eg', 'kw'] as const).map((s) => {
                  const ar = s === 'eg' ? r.eg_ar : r.kw_ar
                  const tr = s === 'eg' ? r.eg_tr : r.kw_tr
                  return (
                    <div key={s} className="min-w-0">
                      <span className="sr-only">{s === 'eg' ? 'Egyptian' : 'Kuwaiti'}: </span>
                      <span lang="ar" dir="rtl" className={`mr-2 font-ar text-[20px] ${s === 'eg' ? 'text-eg' : 'text-kw'}`}>
                        {ar || '–'}
                      </span>
                      {tr ? <Translit text={tr} variety={s} className="text-[15px] text-ink-soft" /> : null}
                    </div>
                  )
                })}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={good.length === 0}
              onClick={() => setStatus(`Design preview: ${good.length} cards would be added to My phrases, priority 1.`)}
              className="btn-primary min-h-12 rounded-[14px] px-6 font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add {good.length} {good.length === 1 ? 'card' : 'cards'}
            </button>
            <p aria-live="polite" className="m-0 text-[15px] text-ink-soft">
              {status}
            </p>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}

export default function QuickAdd() {
  const [mode, setMode] = useState<'one' | 'list'>('one')
  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-8">
      <PageHeader title="Quick add" intro="Add a phrase you just heard from family or friends, or paste a whole list at once." />
      <div className="mb-5">
        <Segmented
          label="What to add"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'one', label: 'One phrase' },
            { value: 'list', label: 'Paste a list' },
          ]}
        />
      </div>
      {mode === 'one' ? <OnePhrase /> : <PasteList />}
    </div>
  )
}
