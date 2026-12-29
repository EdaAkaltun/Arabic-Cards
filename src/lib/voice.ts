/**
 * Browser voice (fallback audio, SPEC §6). Rules found while testing with the user:
 * - Kuwaiti چ is skipped by voices: send تْش
 * - word-final ة is read as "t": send ه
 * The vowelled text (with a sukun on final consonants) comes from the card data.
 */
export function forVoice(text: string): string {
  return text.replace(/چ/g, 'تْش').replace(/ةْ?(?=[\s،؟!.]|$)/g, 'ه')
}

const MALE = /shakir|fahed|hamed|naayf|taim|rami|omar|hamdan|bassel|moaz|jamal|sami|laith|hedi|ismael/i
const NATURAL = /natural|online/i

export function pickVoice(lang: 'ar-EG' | 'ar-KW' | 'ar-SA', gender: 'man' | 'woman') {
  if (!('speechSynthesis' in window)) return undefined
  const vs = speechSynthesis.getVoices()
  const g = (v: SpeechSynthesisVoice) => MALE.test(v.name) === (gender === 'man')
  return (
    vs.find((v) => v.lang === lang && NATURAL.test(v.name) && g(v)) ??
    vs.find((v) => v.lang === lang && NATURAL.test(v.name)) ??
    vs.find((v) => v.lang === lang) ??
    vs.find((v) => v.lang.startsWith('ar') && NATURAL.test(v.name)) ??
    vs.find((v) => v.lang.startsWith('ar'))
  )
}

export function speak(text: string, lang: 'ar-EG' | 'ar-KW' | 'ar-SA', gender: 'man' | 'woman', queue = false) {
  return new Promise<string | null>((resolve) => {
    const voice = pickVoice(lang, gender)
    if (!voice) return resolve(null)
    if (!queue) speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(forVoice(text))
    u.voice = voice
    u.lang = voice.lang
    u.rate = 0.85
    const name = voice.name.replace(/^Microsoft /, '').replace(/ - Arabic.*$/, '')
    u.onend = () => resolve(name)
    u.onerror = () => resolve(name)
    speechSynthesis.speak(u)
  })
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) speechSynthesis.getVoices()
