// Main colour (chosen by the user) -> accent (its complement), plus glows and button text colour.
// The complement uses the painter's (RYB) colour wheel, so green -> pink and blue -> orange,
// which matches how people think of "opposite" colours better than the RGB wheel (green -> purple).

type HSL = [number, number, number]

export function hexToHsl(hex: string): HSL {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslToHex([h, s, l]: HSL): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

// Piecewise map between RGB hue and RYB (painter's) hue
const RGB = [0, 60, 120, 180, 240, 300, 360]
const RYB = [0, 120, 180, 210, 240, 300, 360]
function lerpMap(x: number, from: number[], to: number[]) {
  for (let i = 0; i < from.length - 1; i++) {
    if (x >= from[i] && x <= from[i + 1]) return to[i] + ((x - from[i]) / (from[i + 1] - from[i])) * (to[i + 1] - to[i])
  }
  return x
}
export function complementHue(h: number) {
  const ryb = (lerpMap(((h % 360) + 360) % 360, RGB, RYB) + 180) % 360
  return lerpMap(ryb, RYB, RGB)
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export interface Palette {
  main: string
  accent: string
  onMain: string
}

/** Keep colours bright enough to read on the dark glass (WCAG AA against #141615). */
export function buildPalette(mainHex: string): Palette {
  const [h, s, l] = hexToHsl(mainHex)
  const main = hslToHex([h, Math.max(s, 0.55), Math.min(0.85, Math.max(0.6, l))])
  const accent = hslToHex([complementHue(h), Math.max(s, 0.8), 0.71])
  const onMain = luminance(main) > 0.35 ? '#10140c' : '#ffffff'
  return { main, accent, onMain }
}

export function applyPalette(p: Palette) {
  const root = document.documentElement.style
  root.setProperty('--color-eg', p.main)
  root.setProperty('--color-kw', p.accent)
  root.setProperty('--color-on-eg', p.onMain)
}

export const colorPresets = [
  { name: 'Sage', hex: '#a4f06e' },
  { name: 'Nile blue', hex: '#4fc3ff' },
  { name: 'Mint', hex: '#3ee6b0' },
  { name: 'Saffron', hex: '#ffc24d' },
  { name: 'Lavender', hex: '#b98cff' },
  { name: 'Coral', hex: '#ff8a5c' },
]
