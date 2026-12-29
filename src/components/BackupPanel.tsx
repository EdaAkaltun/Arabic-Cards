// Settings → Your data: save your progress as a file, or load one from another device.
import { useRef, useState, type ChangeEvent } from 'react'
import { backupFileName, BackupError, countReviews, loadProgress, parseBackup, readProgress, type Backup } from '../lib/backup'
import { useSettings, type Settings } from '../lib/settings'
import { Panel } from './ui'

const nf = new Intl.NumberFormat()
const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' })
const answers = (n: number) => `${nf.format(n)} ${n === 1 ? 'answer' : 'answers'}`

export function BackupPanel() {
  const { settings, update } = useSettings()
  const input = useRef<HTMLInputElement>(null)
  const [waiting, setWaiting] = useState<{ backup: Backup; here: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function download() {
    try {
      const now = new Date()
      const url = URL.createObjectURL(new Blob([await readProgress(settings, now)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = backupFileName(now)
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setMessage(`Saved as ${a.download}. Send it to your other device and load it there.`)
    } catch (err) {
      console.error('Could not save the progress file', err)
      setMessage("Your progress couldn't be saved as a file. Please try again.")
    }
  }

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same file can be chosen again
    if (!file) return
    setWaiting(null)
    setMessage('')
    try {
      setWaiting({ backup: parseBackup(await file.text()), here: await countReviews() })
    } catch (err) {
      setMessage(err instanceof BackupError ? err.message : "This file couldn't be opened. Nothing was changed.")
    }
  }

  async function replace() {
    if (!waiting || busy) return
    setBusy(true)
    try {
      const { backup } = waiting
      await loadProgress(backup, new Date(), settings.dayStartHour)
      for (const [key, value] of Object.entries(backup.settings)) update(key as keyof Settings, value)
      setMessage(`Done. ${answers(backup.reviews.length)} loaded. Carry on in Today.`)
    } catch (err) {
      console.error('Could not load the progress file', err)
      setMessage("The file couldn't be loaded. Your progress here is unchanged.")
    }
    setWaiting(null)
    setBusy(false)
  }

  return (
    <Panel title="Your data">
      <p className="m-0 mb-4 text-[15px] text-ink-soft">
        Take your progress to another phone or computer: download it here, then load the file there. The file holds your answers and settings as they are now.
      </p>
      {waiting ? (
        <div className="flex flex-col gap-3 rounded-[14px] border border-kw/40 bg-kw/8 p-4" role="group" aria-label="Confirm loading progress">
          <p className="m-0 font-bold">Replace the progress on this device?</p>
          <p className="m-0 text-[15px] text-ink-soft">
            The file has {answers(waiting.backup.reviews.length)}, saved {when.format(waiting.backup.savedAt)}. This device has {answers(waiting.here)}, which
            it will replace, along with your settings.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void replace()}
              className="min-h-11 rounded-[12px] bg-kw/15 px-4 font-bold text-kw ring-1 ring-inset ring-kw/40 hover:bg-kw/25"
            >
              {busy ? 'Loading…' : 'Yes, replace it'}
            </button>
            <button type="button" disabled={busy} onClick={() => setWaiting(null)} className="btn-glass min-h-11 rounded-[12px] px-4">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void download()} className="btn-glass min-h-11 rounded-[12px] px-4 font-bold">
            Download progress
          </button>
          <button type="button" onClick={() => input.current?.click()} className="btn-glass min-h-11 rounded-[12px] px-4 font-bold">
            Load progress
          </button>
        </div>
      )}
      <input ref={input} type="file" accept=".json,application/json" onChange={(e) => void choose(e)} className="hidden" aria-label="Progress file" />
      <p aria-live="polite" className="m-0 mt-3 text-[15px] text-ink-soft">
        {message}
      </p>
    </Panel>
  )
}
