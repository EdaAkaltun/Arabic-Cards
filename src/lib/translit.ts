export type Variety = 'eg' | 'kw' | 'msa'

/**
 * Friendly transliteration style chosen by the user (SPEC §3): el- for the article,
 * ay/aw for ee/oo/ai, Egyptian short i shown as e. Numbers 2/3/7 stay.
 * The word lists are never changed; this runs only for display.
 */
export function friendlyTranslit(t: string, v: Variety): string {
  if (v === 'msa') return t
  return t.replace(/[A-Za-z0-9]+/g, (w) => {
    let x = w.replace(/^il(?=[^aeiou-])/, 'el-').replace(/^i(.)\1/, 'e$1$1')
    x = x.replace(/ee/g, 'ay').replace(/oo/g, 'aw').replace(/ai/g, 'ay')
    if (v === 'eg') x = x.replace(/(^|[^i])i(?!i)/g, '$1e')
    return x
  })
}

/** Split a transliteration so the letter-digits 2, 3, 7 can be highlighted. */
export function translitParts(t: string): { text: string; digit: boolean }[] {
  return t
    .split(/([237])/)
    .filter(Boolean)
    .map((text) => ({ text, digit: /^[237]$/.test(text) }))
}
