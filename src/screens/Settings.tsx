import { useState } from 'react'
import { buildPalette, colorPresets } from '../lib/color'
import { useSettings, type ArFont } from '../lib/settings'
import { speak } from '../lib/voice'
import { BackupPanel } from '../components/BackupPanel'
import { PageHeader, Panel, Segmented, SettingRow, Switch } from '../components/ui'
import { Translit } from '../components/card'
import { resetToday } from '../lib/study'
import { useSyncStatus } from '../lib/sync'

const fonts: ArFont[] = ['Noto Naskh Arabic', 'Amiri', 'Scheherazade New']

export default function Settings() {
  const { settings, update, reset } = useSettings()
  const { user } = useSyncStatus()
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const [confirmToday, setConfirmToday] = useState(false)
  const [todayDone, setTodayDone] = useState(false)
  const [voiceName, setVoiceName] = useState<string | null | undefined>(undefined)
  const palette = buildPalette(settings.mainColor)

  async function testVoice() {
    const name = await speak('عَامِلْ إِيهْ؟', 'ar-EG', settings.voice)
    setVoiceName(name)
  }

  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-8">
      <PageHeader title="Settings" intro="Changes apply straight away." />

      <div className="flex flex-col gap-5">
        <Panel title="Practice">
          <SettingRow title="Dialect" help="Practise Egyptian, Kuwaiti, or both side by side on every card.">
            <Segmented
              label="Dialect"
              value={settings.practice}
              onChange={(v) => update('practice', v)}
              options={[
                { value: 'both', label: 'Both' },
                { value: 'eg', label: 'Egyptian' },
                { value: 'kw', label: 'Kuwaiti' },
              ]}
            />
          </SettingRow>
          <SettingRow title="Direction" help="English to Arabic: see “water”, say mayya. Arabic to English: hear mayya, say “water”.">
            <Segmented
              label="Direction"
              value={settings.direction}
              onChange={(v) => update('direction', v)}
              options={[
                { value: 'en-ar', label: 'English → Arabic' },
                { value: 'ar-en', label: 'Arabic → English' },
                { value: 'mixed', label: 'Mixed' },
              ]}
            />
          </SettingRow>
          <SettingRow title="Show MSA" help="A small line with the formal Arabic form under each answer.">
            <Switch label="Show MSA" checked={settings.msa} onChange={(v) => update('msa', v)} />
          </SettingRow>
          <SettingRow title="New cards per day" help="10 at most. New cards only appear after all reviews are done.">
            <label className="flex items-center gap-3">
              <span className="sr-only">New cards per day</span>
              <input
                type="range"
                name="dailyNew"
                min={1}
                max={10}
                value={settings.dailyNew}
                onChange={(e) => update('dailyNew', Number(e.target.value))}
                className="w-40 accent-[var(--color-eg)]"
              />
              <output className="w-6 text-right font-bold tabular">{settings.dailyNew}</output>
            </label>
          </SettingRow>
          <SettingRow title="New day starts at" help="Study after midnight still counts for the day before.">
            <label>
              <span className="sr-only">New day starts at</span>
              <select
                name="dayStartHour"
                value={settings.dayStartHour}
                onChange={(e) => update('dayStartHour', Number(e.target.value))}
                className="field min-h-11 rounded-[12px] px-3"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>
          </SettingRow>
        </Panel>

        <Panel title="Audio">
          <SettingRow title="Voice" help="Egyptian: Shakir or Salma. Kuwaiti: Fahed or Noura.">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                label="Voice"
                value={settings.voice}
                onChange={(v) => update('voice', v)}
                options={[
                  { value: 'man', label: 'Man' },
                  { value: 'woman', label: 'Woman' },
                ]}
              />
              <button type="button" onClick={() => void testVoice()} className="btn-glass min-h-11 rounded-full px-4 font-bold text-eg">
                Test
              </button>
            </div>
          </SettingRow>
          <p aria-live="polite" className="m-0 -mt-2 mb-2 text-[15px] text-ink-soft">
            {voiceName === null ? 'No Arabic voice found. Open the app in Microsoft Edge with internet on.' : voiceName ? `Speaking: ${voiceName}` : null}
          </p>
          <SettingRow title="Play audio automatically" help="Egyptian first, then Kuwaiti, when the answer appears.">
            <Switch label="Play audio automatically" checked={settings.autoplay} onChange={(v) => update('autoplay', v)} />
          </SettingRow>
        </Panel>

        <Panel title="Look">
          <SettingRow title="Main colour" help="The accent is worked out for you: the opposite colour on the painter's wheel.">
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Main colour">
                {colorPresets.map((p) => {
                  const pal = buildPalette(p.hex)
                  const on = settings.mainColor.toLowerCase() === p.hex
                  return (
                    <button
                      key={p.hex}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={p.name}
                      title={p.name}
                      onClick={() => update('mainColor', p.hex)}
                      className={`grid size-11 place-items-center rounded-full border ${on ? 'border-ink' : 'border-line hover:border-ink/40'}`}
                    >
                      <span className="size-7 rounded-full" style={{ background: `linear-gradient(135deg, ${pal.main} 50%, ${pal.accent} 50%)` }} />
                    </button>
                  )
                })}
              </div>
              <label className="flex items-center gap-3 text-[15px] text-ink-soft">
                Own colour
                <input
                  type="color"
                  name="mainColor"
                  value={settings.mainColor}
                  onChange={(e) => update('mainColor', e.target.value)}
                  className="h-11 w-14 cursor-pointer rounded-[12px] border border-line bg-transparent p-1"
                />
              </label>
              <p className="m-0 flex items-center gap-2 text-[15px] text-ink-soft">
                <span className="size-4 rounded-full" style={{ background: palette.main }} aria-hidden="true" /> Egyptian
                <span className="ml-2 size-4 rounded-full" style={{ background: palette.accent }} aria-hidden="true" /> Kuwaiti and accent
              </p>
            </div>
          </SettingRow>
          <SettingRow title="Arabic font">
            <Segmented
              label="Arabic font"
              value={settings.arFont}
              onChange={(v) => update('arFont', v)}
              options={fonts.map((f) => ({
                value: f,
                label: <span style={{ fontFamily: `"${f}"` }}>{f === 'Noto Naskh Arabic' ? 'Noto Naskh' : f === 'Scheherazade New' ? 'Scheherazade' : f}</span>,
              }))}
            />
          </SettingRow>
          <div className="mb-2 rounded-[14px] border border-line bg-ink/5 py-3 text-center">
            <p lang="ar" dir="rtl" className="m-0 font-ar text-[40px] leading-[1.7]">
              {settings.vowelMarks ? 'صَبَاحْ الْخِيرْ' : 'صباح الخير'}
            </p>
          </div>
          <SettingRow title="Vowel marks" help="Harakat as in the Quran. Turn off later to practise reading everyday text.">
            <Switch label="Vowel marks" checked={settings.vowelMarks} onChange={(v) => update('vowelMarks', v)} />
          </SettingRow>
          <SettingRow title="Transliteration">
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <Segmented
                label="Transliteration style"
                value={settings.translitStyle}
                onChange={(v) => update('translitStyle', v)}
                options={[
                  { value: 'friendly', label: 'Friendly' },
                  { value: 'original', label: 'Original' },
                ]}
              />
              <Translit text="sabaa7 ilkheer" variety="eg" className="text-[15px] text-ink-soft" />
            </div>
          </SettingRow>
          <SettingRow title="Show transliteration">
            <Switch label="Show transliteration" checked={settings.showTranslit} onChange={(v) => update('showTranslit', v)} />
          </SettingRow>
          <SettingRow title="Pictures" help="ARASAAC pictograms on the cards.">
            <Switch label="Pictures" checked={settings.pictures} onChange={(v) => update('pictures', v)} />
          </SettingRow>
        </Panel>

        <BackupPanel />

        {user && (
          <Panel title="Account">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="m-0 text-[15px] text-ink-soft">
                Signed in as <span className="font-bold text-ink">{user}</span>. Your progress syncs to every device you sign in on.
              </p>
              <a href="/cdn-cgi/access/logout" className="btn-glass inline-flex min-h-11 items-center rounded-[12px] px-4 font-bold">
                Sign out
              </a>
            </div>
          </Panel>
        )}

        <Panel title="Today's progress">
          <p className="m-0 mb-4 text-[15px] text-ink-soft">
            Undo everything you studied today, as if you hadn't started: today's answers are removed, the cards go back to how they were this morning, and you
            get today's 10 new cards again.
          </p>
          {confirmToday ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm reset of today">
              <span className="mr-2 font-bold">Undo today's study?</span>
              <button
                type="button"
                onClick={async () => {
                  await resetToday(new Date(), settings.dayStartHour)
                  setConfirmToday(false)
                  setTodayDone(true)
                }}
                className="min-h-11 rounded-[12px] bg-kw/15 px-4 font-bold text-kw ring-1 ring-inset ring-kw/40 hover:bg-kw/25"
              >
                Yes, undo today
              </button>
              <button type="button" onClick={() => setConfirmToday(false)} className="btn-glass min-h-11 rounded-[12px] px-4">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmToday(true)
                setTodayDone(false)
              }}
              className="btn-glass min-h-11 rounded-[12px] px-4 font-bold"
            >
              Reset today's progress
            </button>
          )}
          <p aria-live="polite" className="m-0 mt-3 text-[15px] text-ink-soft">
            {todayDone ? 'Done. Today starts fresh.' : ''}
          </p>
        </Panel>

        <Panel title="Reset">
          <p className="m-0 mb-4 text-[15px] text-ink-soft">
            Put every setting on this page back to how it started: colour, voice, font, dialect and so on. Your cards are not touched.
          </p>
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm reset">
              <span className="mr-2 font-bold">Reset all settings?</span>
              <button
                type="button"
                onClick={() => {
                  reset()
                  setConfirmReset(false)
                  setResetDone(true)
                }}
                className="min-h-11 rounded-[12px] bg-kw/15 px-4 font-bold text-kw ring-1 ring-inset ring-kw/40 hover:bg-kw/25"
              >
                Yes, reset
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="btn-glass min-h-11 rounded-[12px] px-4">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setConfirmReset(true)
                setResetDone(false)
              }}
              className="btn-glass min-h-11 rounded-[12px] px-4 font-bold"
            >
              Reset settings
            </button>
          )}
          <p aria-live="polite" className="m-0 mt-3 text-[15px] text-ink-soft">
            {resetDone ? 'Settings are back to the defaults.' : ''}
          </p>
        </Panel>
      </div>
    </div>
  )
}
