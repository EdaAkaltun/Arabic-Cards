// Reads the word lists for display in Browse / Record during the design phase.
// (No database yet: Phase 1 imports these into IndexedDB.)
const files = import.meta.glob(['/data/*.csv', '!/data/pictograms.csv'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface WordRow {
  id: string
  priority: 1 | 2 | 3
  en: string
  eg_ar: string
  eg_tr: string
  kw_ar: string
  kw_tr: string
  msa_ar: string
  msa_tr: string
  type: 'w' | 'p' | 'v'
  notes: string
  theme: string
  themeLabel: string
}

const themeLabels: Record<string, string> = {
  greetings_social: 'Greetings & social',
  fruits: 'Fruits',
  vegetables: 'Vegetables',
  drinks: 'Drinks',
  food_basics: 'Food basics',
  meals: 'Meals & cooking',
  restaurant: 'Restaurant & eating out',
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
}

function themeOf(path: string) {
  const slug = path.split('/').pop()!.replace(/^\d+[a-z]?_/, '').replace(/\.csv$/, '')
  const label = themeLabels[slug] ?? slug.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
  return { slug, label }
}

export const words: WordRow[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([path, raw]) => {
    const { slug, label } = themeOf(path)
    const [header, ...lines] = raw.trim().split(/\r?\n/)
    const cols = header.split(',')
    return lines.map((line) => {
      const vals = line.split(',') // the CSVs never contain commas inside fields
      const r = Object.fromEntries(cols.map((c, i) => [c, (vals[i] ?? '').trim()]))
      return { ...r, priority: Number(r.priority) as 1 | 2 | 3, theme: slug, themeLabel: label } as WordRow
    })
  })

export const themes = Array.from(new Map(words.map((w) => [w.theme, w.themeLabel])).entries()).map(([slug, label]) => ({ slug, label }))
