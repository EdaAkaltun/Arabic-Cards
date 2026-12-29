// Turns the CSV word lists into notes (one per row) and cards (one per note).
// Pure functions: no database, no Vite-only APIs, so they can be unit tested.
import Papa from 'papaparse'

export type Priority = 1 | 2 | 3
export type NoteType = 'w' | 'p' | 'v'

/** One concept from a CSV row (or added by the user). */
export interface Note {
  id: string
  source: 'csv' | 'user'
  theme: string
  themeLabel: string
  /** Position in the CSV files, used to keep a stable order inside a theme */
  order: number
  priority: Priority
  type: NoteType
  en: string
  eg_ar: string
  eg_tr: string
  kw_ar: string
  kw_tr: string
  msa_ar: string
  msa_tr: string
  notes: string
  /** Automatic tags (variety, theme, type, priority, same-EG-KW) */
  tags: string[]
  /** Tags the user adds later (Phase 3) */
  userTags: string[]
  suspended: boolean
  editedByUser: boolean
  updatedAt: number
  deviceId: string
}

/** Fields that come from the CSV and may be refreshed if the user hasn't edited the note. */
export const csvFields = [
  'theme',
  'themeLabel',
  'order',
  'priority',
  'type',
  'en',
  'eg_ar',
  'eg_tr',
  'kw_ar',
  'kw_tr',
  'msa_ar',
  'msa_tr',
  'notes',
  'tags',
] as const

export const themeLabels: Record<string, string> = {
  greetings_social: 'Greetings & social',
  pronouns: 'Pronouns & this / that',
  family: 'Family',
  people: 'People & jobs',
  questions: 'Questions',
  where_words: 'Where things are',
  linking_words: 'Linking & filler words',
  basic_verbs: 'Basic verbs',
  moving_verbs: 'Moving & daily verbs',
  talking_verbs: 'Talking & thinking verbs',
  social_verbs: 'Going out & social verbs',
  hands_on_verbs: 'Hands-on verbs',
  numbers_0_10: 'Numbers 0 to 10',
  numbers_11_up: 'Numbers 11 and up',
  days_months: 'Days, months & holidays',
  time: 'Time',
  fruits: 'Fruits',
  vegetables: 'Vegetables',
  drinks: 'Drinks',
  food_basics: 'Food basics',
  meals: 'Meals & cooking',
  restaurant: 'Restaurant & eating out',
  house_rooms: 'House & rooms',
  furniture: 'Furniture',
  home_tech: 'Home tech & electricity',
  bathroom_cleaning: 'Bathroom & cleaning',
  everyday_things: 'Everyday things',
  daily_routine: 'Daily routine',
  kitchen_utensils: 'Kitchen: plates & utensils',
  kitchen_appliances: 'Kitchen appliances',
  places: 'Places in town',
  transport: 'Transport & driving',
  directions: 'Asking directions',
  travel: 'Travel',
  describing_things: 'Describing things',
  describing_people: 'Describing people',
  body: 'Body',
  health: 'Health & doctor',
  feelings: 'Feelings & love',
  money: 'Money & paying',
  work: 'Work & office',
  school_language: 'School & learning Arabic',
  commands: 'Commands & requests',
  short_answers: 'I want, I can, I know',
  god_phrases: 'God phrases & blessings',
  opinions: 'Opinions & agreeing',
  reactions: 'Reactions & small talk',
  weather_seasons: 'Weather & seasons',
  nature_animals: 'Nature & animals',
  colours: 'Colours & metals',
  clothes: 'Clothes & accessories',
  shopping: 'Shopping & bargaining',
  my_phrases: 'My phrases',
}

/** 'data/06a_fruits.csv' → { slug: 'fruits', label: 'Fruits' } */
export function themeOf(path: string) {
  const slug = path
    .split('/')
    .pop()!
    .replace(/^\d+[a-z]?_/, '')
    .replace(/\.csv$/, '')
  const label = themeLabels[slug] ?? slug.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
  return { slug, label }
}

const typeTag = { w: 'word', p: 'phrase', v: 'verb' } as const

export function autoTags(n: Pick<Note, 'theme' | 'type' | 'priority' | 'eg_ar' | 'kw_ar' | 'msa_ar'>): string[] {
  const tags: string[] = []
  if (n.eg_ar) tags.push('EG')
  if (n.kw_ar) tags.push('KW')
  if (n.msa_ar) tags.push('MSA')
  tags.push(n.theme, typeTag[n.type], `p${n.priority}`)
  if (n.eg_ar && n.eg_ar.trim() === n.kw_ar.trim()) tags.push('same-EG-KW')
  return tags
}

type Row = Record<'id' | 'priority' | 'en' | 'eg_ar' | 'eg_tr' | 'kw_ar' | 'kw_tr' | 'msa_ar' | 'msa_tr' | 'type' | 'notes', string>

/** Parse one CSV file into notes. `startOrder` keeps the order across files. */
export function notesFromCsv(text: string, path: string, startOrder: number, deviceId: string, now = Date.now()): Note[] {
  const { slug, label } = themeOf(path)
  const parsed = Papa.parse<Row>(text.trim(), { header: true, skipEmptyLines: true, transform: (v) => v.trim() })
  return parsed.data
    .filter((r) => r.id && r.en)
    .map((r, i) => {
      const priority = ([1, 2, 3].includes(Number(r.priority)) ? Number(r.priority) : 2) as Priority
      const type = (['w', 'p', 'v'].includes(r.type) ? r.type : 'w') as NoteType
      const base = {
        id: r.id,
        theme: slug,
        type,
        priority,
        eg_ar: r.eg_ar ?? '',
        kw_ar: r.kw_ar ?? '',
        msa_ar: r.msa_ar ?? '',
      }
      return {
        ...base,
        source: 'csv',
        themeLabel: label,
        order: startOrder + i,
        en: r.en,
        eg_tr: r.eg_tr ?? '',
        kw_tr: r.kw_tr ?? '',
        msa_tr: r.msa_tr ?? '',
        notes: r.notes ?? '',
        tags: autoTags(base),
        userTags: [],
        suspended: false,
        editedByUser: false,
        updatedAt: now,
        deviceId,
      } satisfies Note
    })
}

/** Does the CSV version differ from what is stored? (only CSV-owned fields) */
export function csvChanged(stored: Note, fresh: Note) {
  return csvFields.some((k) => JSON.stringify(stored[k]) !== JSON.stringify(fresh[k]))
}
