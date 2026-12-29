// Parse a pasted list of cards. One card per line:
//   english | Egyptian Arabic | Egyptian translit | Kuwaiti Arabic | Kuwaiti translit | note (optional)
// Also accepts tabs (pasting from a spreadsheet), markdown tables, numbering and bullets.

export interface ParsedRow {
  line: number
  en: string
  eg_ar: string
  eg_tr: string
  kw_ar: string
  kw_tr: string
  notes: string
  problems: string[]
}

const ARABIC = /[؀-ۿ]/

export function parseList(text: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  text.split(/\r?\n/).forEach((raw, i) => {
    let line = raw.trim()
    if (!line || /^\|?\s*:?-{3,}/.test(line)) return // empty or markdown table rule
    line = line.replace(/^(\d+[.)]|[-*•])\s+/, '') // numbering / bullets
    const cells = (line.includes('|') ? line.replace(/^\||\|$/g, '').split('|') : line.split('\t')).map((c) => c.trim())
    if (cells.length < 2) {
      rows.push({ line: i + 1, en: line, eg_ar: '', eg_tr: '', kw_ar: '', kw_tr: '', notes: '', problems: ['Not in the list format (use | between parts)'] })
      return
    }
    if (/^english$/i.test(cells[0])) return // header row
    const [en = '', eg_ar = '', eg_tr = '', kw_ar = '', kw_tr = '', ...rest] = cells
    const problems: string[] = []
    if (!en) problems.push('English is missing')
    if (!eg_ar && !kw_ar) problems.push('No Arabic')
    if (eg_ar && !ARABIC.test(eg_ar)) problems.push('Egyptian Arabic is not in Arabic script')
    if (kw_ar && !ARABIC.test(kw_ar)) problems.push('Kuwaiti Arabic is not in Arabic script')
    if (eg_ar && !eg_tr) problems.push('Egyptian transliteration missing')
    if (kw_ar && !kw_tr) problems.push('Kuwaiti transliteration missing')
    rows.push({ line: i + 1, en, eg_ar, eg_tr, kw_ar, kw_tr, notes: rest.join(' ').replace(/,/g, ';'), problems })
  })
  return rows
}

export function listRequest(topic: string, count: number) {
  const about = topic.trim() || 'everyday conversation'
  return `Make a list of ${count} useful words and phrases about "${about}" for learning spoken Egyptian and Kuwaiti Arabic (how people really talk, not MSA).

Reply with only the list: one item per line, no header, no numbering, no extra text, in exactly this format:
english | Egyptian in Arabic script | Egyptian transliteration | Kuwaiti in Arabic script | Kuwaiti transliteration | short note (optional)

Transliteration rules: 2 = ء, 3 = ع, 7 = ح, kh = خ, gh = غ, sh = ش, q = ق, ch = Kuwaiti چ, g = hard g, doubled vowels are long (aa, ii, uu, ee, oo). Verbs as "past - present" in the he-form. Do not use commas anywhere. If Egyptian and Kuwaiti say it the same way, repeat it in both columns. Use the note for gender forms or false friends.

Example:
water | مية | mayya | ماي | maay |`
}
