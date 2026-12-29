// Picture (ARASAAC pictogram id) per word, from data/pictograms.csv.
// Made by scripts/match-pictograms.mjs; 0 means "no picture" on purpose.
import raw from '/data/pictograms.csv?raw'

export const pictures = new Map<string, number>()
for (const line of raw.trim().split(/\r?\n/).slice(1)) {
  const [id, pic] = line.split(',')
  const n = Number(pic)
  if (id && n > 0) pictures.set(id, n)
}
