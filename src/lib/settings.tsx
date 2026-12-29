import { applyPalette, buildPalette } from './color'
import { drawFavicon } from './favicon'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { queueSettings, setSettingsHandler } from './sync'

export type Practice = 'both' | 'eg' | 'kw'
export type Direction = 'en-ar' | 'ar-en' | 'mixed'
export type ArFont = 'Noto Naskh Arabic' | 'Amiri' | 'Scheherazade New'

export interface Settings {
  practice: Practice
  direction: Direction
  voice: 'man' | 'woman'
  autoplay: boolean
  arFont: ArFont
  vowelMarks: boolean
  pictures: boolean
  translitStyle: 'friendly' | 'original'
  showTranslit: boolean
  msa: boolean
  dailyNew: number
  dayStartHour: number
  mainColor: string
  /** Today panel next to the study card: open or collapsed into a slim rail */
  todayPanel: boolean
}

export const defaultSettings: Settings = {
  practice: 'both',
  direction: 'en-ar',
  voice: 'man',
  autoplay: true,
  arFont: 'Noto Naskh Arabic',
  vowelMarks: true,
  pictures: true,
  translitStyle: 'friendly',
  showTranslit: true,
  msa: true,
  dailyNew: 10,
  dayStartHour: 4,
  mainColor: '#a4f06e',
  todayPanel: true,
}

const KEY = 'arabic-cards:settings:v1'
/** When the settings were last changed on any device (for sync: newest wins) */
const AT_KEY = 'arabic-cards:settings-at'

function clean(raw: Partial<Settings>): Settings {
  const s = { ...defaultSettings, ...raw }
  s.dailyNew = Math.min(10, Math.max(1, Math.round(Number(s.dailyNew) || 10))) // hard maximum of 10
  return s
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? clean(JSON.parse(raw) as Partial<Settings>) : defaultSettings
  } catch {
    return defaultSettings
  }
}

interface Ctx {
  settings: Settings
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  reset: () => void
}
const SettingsContext = createContext<Ctx | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load)
  /** Set when the change was made here (not received from another device), so it gets sent */
  const changedHere = useRef(false)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings))
    document.documentElement.style.setProperty('--ar-font', `"${settings.arFont}"`)
    if (changedHere.current) {
      changedHere.current = false
      const at = Date.now()
      localStorage.setItem(AT_KEY, String(at))
      void queueSettings(settings, at)
    }
  }, [settings])

  useEffect(() => {
    setSettingsHandler((remote, at) => {
      if (at <= Number(localStorage.getItem(AT_KEY) ?? 0)) return
      localStorage.setItem(AT_KEY, String(at))
      setSettings(clean(remote as Partial<Settings>))
    })
  }, [])

  useEffect(() => {
    const p = buildPalette(settings.mainColor)
    applyPalette(p)
    void drawFavicon(p.main, p.accent)
  }, [settings.mainColor])

  const update: Ctx['update'] = (key, value) => {
    changedHere.current = true
    setSettings((s) => ({ ...s, [key]: value }))
  }
  const reset = () => {
    changedHere.current = true
    setSettings(defaultSettings)
  }
  return <SettingsContext.Provider value={{ settings, update, reset }}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings outside SettingsProvider')
  return ctx
}
