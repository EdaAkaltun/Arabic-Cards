// Finds an ARASAAC pictogram for each word and writes data/pictograms.csv (id,arasaac_id,keyword).
// Rows already in that file are kept (so hand fixes survive); pass --redo to search everything again,
// or --loose to give words without a picture the closest match (top search result, then the main word).
// A row with arasaac_id 0 means "no picture" on purpose.
//   node scripts/match-pictograms.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const DATA = join(import.meta.dirname, '..', 'data')
const OUT = join(DATA, 'pictograms.csv')
const API = 'https://api.arasaac.org/v1/pictograms/en'
const redo = process.argv.includes('--redo')
const loose = process.argv.includes('--loose')

function readCsv(file) {
  const [head, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/)
  const cols = head.split(',')
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v.trim()])))
}

const notes = readdirSync(DATA)
  .filter((f) => f.endsWith('.csv') && f !== 'pictograms.csv')
  .sort()
  .flatMap((f) => readCsv(join(DATA, f)))

const known = new Map(existsSync(OUT) && !redo ? readCsv(OUT).map((r) => [r.id, r]) : [])

/** "to go out / to leave" → "go out"; "hello (peace be upon you)" → "hello" */
function queryFor(n) {
  let q = n.en
    .split(' / ')[0]
    .replace(/\(.*?\)/g, '')
    .replace(/\.\.\.|…/g, '')
    .replace(/[?!.]/g, '')
    .trim()
    .toLowerCase()
  if (n.type === 'v') q = q.replace(/^to /, '')
  return q
}

async function get(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(`${API}/${path}`)
      if (r.status === 404) return []
      if (r.ok) return await r.json()
    } catch {}
    await new Promise((res) => setTimeout(res, 1000 * (attempt + 1)))
  }
  return []
}

const STOP = new Set(
  'a an the to of in on at for with from my your his her our their me you him us them i we he she it they is are was be do does did not no yes this that these those and or but so if what where when who how why which there here very just please can will would some any have has had get got let about up out off'.split(
    ' ',
  ),
)

/** The longest meaningful word of a phrase: "where's the bathroom?" → "bathroom" */
function mainWord(q) {
  const words = q
    .replace(/['’]s/g, '')
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
  return words.sort((a, b) => b.length - a.length)[0] ?? ''
}

async function closest(n) {
  const q = queryFor(n)
  for (const term of [q, mainWord(q)]) {
    if (!term) continue
    const res = await get(`search/${encodeURIComponent(term)}`)
    if (Array.isArray(res) && res.length) return { id: res[0]._id, keyword: term }
  }
  return null
}

async function match(n) {
  const q = queryFor(n)
  if (!q) return null
  const best = await get(`bestsearch/${encodeURIComponent(q)}`)
  if (Array.isArray(best) && best.length) return { id: best[0]._id, keyword: q }
  if (n.type === 'p') return null // phrases: close matches only, better none than misleading
  const any = await get(`search/${encodeURIComponent(q)}`)
  const exact = Array.isArray(any) ? any.find((p) => p.keywords?.some((k) => k.keyword?.toLowerCase() === q)) : null
  return exact ? { id: exact._id, keyword: q } : null
}

const todo = notes.filter((n) => !known.has(n.id) || (loose && known.get(n.id).arasaac_id === '0'))
console.log(`${notes.length} words, ${known.size} already matched, searching ${todo.length}…`)
let done = 0
let found = 0
const results = new Map(known)
async function worker() {
  while (todo.length) {
    const n = todo.shift()
    const m = (await match(n)) ?? (loose ? await closest(n) : null)
    results.set(n.id, { id: n.id, arasaac_id: String(m?.id ?? 0), keyword: m?.keyword ?? queryFor(n) })
    if (m) found++
    if (++done % 100 === 0) console.log(`  ${done} searched, ${found} pictures found`)
  }
}
await Promise.all(Array.from({ length: 4 }, worker))

const order = new Map(notes.map((n, i) => [n.id, i]))
const rows = [...results.values()].filter((r) => order.has(r.id)).sort((a, b) => order.get(a.id) - order.get(b.id))
writeFileSync(OUT, 'id,arasaac_id,keyword\n' + rows.map((r) => `${r.id},${r.arasaac_id},${r.keyword.replace(/,/g, ' ')}`).join('\n') + '\n')
const withPic = rows.filter((r) => r.arasaac_id !== '0').length
console.log(`Done: ${withPic} of ${rows.length} words have a picture. Saved data/pictograms.csv`)
