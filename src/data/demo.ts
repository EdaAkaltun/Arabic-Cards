// Demo content for the design phase only. Real cards come from data/*.csv in Phase 1.

export interface Form {
  ar: string
  tr: string
  /** Vowelled text with final sukun, used for display (vowel marks on) and for the voice */
  say: string
  /** Display-only vowelled spelling when it differs from `say` (e.g. Egyptian ق spoken as hamza) */
  vow?: string
}

export interface DemoCard {
  id: string
  en: string
  eg: Form
  kw: Form
  msa: { ar: string; tr: string }
  note?: string
  pic?: number
  /** Your own recording (Record / Quick add). Design phase: a label only */
  mine?: string
}

export const demoCards: DemoCard[] = [
  { id: 'fd002', en: 'water', pic: 2248, eg: { ar: 'مية', say: 'مَيَّةْ', tr: 'mayya' }, kw: { ar: 'ماي', say: 'مَايْ', tr: 'maay' }, msa: { ar: 'ماء', tr: 'maa2' }, mine: 'Mine' },
  { id: 'gr009', en: 'how are you? (to a man)', pic: 11597, eg: { ar: 'إزيك؟', say: 'إِزَّيَّكْ؟', tr: 'izzayyak?' }, kw: { ar: 'شلونك؟', say: 'شْلُونَكْ؟', tr: 'shlonak?' }, msa: { ar: 'كيف حالك؟', tr: 'kayfa 7aaluk?' }, note: 'To a woman: Egyptian izzayyik?, Kuwaiti shlonich?', mine: 'Mine' },
  { id: 'gr010', en: 'how are you? (to a woman)', pic: 10273, eg: { ar: 'إزيك؟', say: 'إِزَّيِّكْ؟', tr: 'izzayyik?' }, kw: { ar: 'شلونچ؟', say: 'شْلُونِچْ؟', tr: 'shlonich?' }, msa: { ar: 'كيف حالكِ؟', tr: 'kayfa 7aaluki?' }, note: 'Kuwaiti turns k into ch.' },
  { id: 'gr013', en: "what's new? / how's it going?", pic: 6522, eg: { ar: 'عامل إيه؟', say: 'عَامِلْ إِيهْ؟', tr: '3aamil eeh?' }, kw: { ar: 'شخبارك؟', say: 'شَخْبَارَكْ؟', tr: 'shakhbaarak?' }, msa: { ar: 'ما أخبارك؟', tr: 'maa akhbaaruk?' }, note: 'Egyptian to a woman: 3aamla eeh?' },
  { id: 'ex012', en: "I don't know", pic: 7180, eg: { ar: 'مش عارف', say: 'مِشْ عَارِفْ', tr: 'mish 3aarif' }, kw: { ar: 'ما أدري', say: 'مَا أَدْرِي', tr: 'ma adri' }, msa: { ar: 'لا أعرف', tr: 'laa a3rif' }, note: 'Egyptian, said by a woman: mish 3arfa.' },
  { id: 'ad006', en: 'old (things)', pic: 4770, eg: { ar: 'قديم', vow: 'قَدِيمْ', say: 'أَدِيمْ', tr: '2adiim' }, kw: { ar: 'قديم', say: 'قَدِيمْ', tr: 'gadiim' }, msa: { ar: 'قديم', tr: 'qadiim' }, note: 'Same spelling, different sound: Egyptian says ق as a glottal stop, Kuwaiti as g.' },
  { id: 'fd007', en: 'fish', pic: 2520, eg: { ar: 'سمك', say: 'سَمَكْ', tr: 'samak' }, kw: { ar: 'سمچ', say: 'سِمَچْ', tr: 'simach' }, msa: { ar: 'سمك', tr: 'samak' }, note: 'Kuwaiti k becomes ch.' },
  { id: 'vb005', en: 'to see', pic: 2474, eg: { ar: 'شاف - يشوف', say: 'شَافْ، يِشُوفْ', tr: 'shaaf - yishuuf' }, kw: { ar: 'شاف - يشوف', say: 'شَافْ، يْشُوفْ', tr: 'shaaf - yshuuf' }, msa: { ar: 'رأى - يرى', tr: 'ra2aa - yaraa' }, note: 'Verbs show past - present: he saw, he sees.' },
  { id: 'ex014', en: "I don't want", pic: 6156, eg: { ar: 'مش عايز', say: 'مِشْ عَايِزْ', tr: 'mish 3aayiz' }, kw: { ar: 'ما أبي', say: 'مَا أَبِي', tr: 'ma abi' }, msa: { ar: 'لا أريد', tr: 'laa uriid' } },
  { id: 'ex016', en: "I can't", eg: { ar: 'مقدرش', vow: 'مَقْدَرْشْ', say: 'مَأْدَرْشْ', tr: 'ma2darsh' }, kw: { ar: 'ما أقدر', say: 'مَا أَقْدَرْ', tr: 'ma agdar' }, msa: { ar: 'لا أستطيع', tr: 'laa astatii3' }, note: 'Egyptian also: mish 2aadir.' },
  { id: 'fd003', en: 'bread', pic: 10230, eg: { ar: 'عيش', say: 'عِيشْ', tr: '3eesh' }, kw: { ar: 'خبز', say: 'خُبِزْ', tr: 'khubiz' }, msa: { ar: 'خبز', tr: 'khubz' }, note: 'Careful: in Kuwait 3eesh means rice.' },
  { id: 'fd004', en: 'rice', pic: 39387, eg: { ar: 'رز', say: 'رُزّ', tr: 'rozz' }, kw: { ar: 'عيش', say: 'عِيشْ', tr: '3eesh' }, msa: { ar: 'أرز', tr: 'aruzz' }, note: 'Careful: in Egypt 3eesh means bread.' },
  { id: 'gr027', en: 'good night', pic: 38569, eg: { ar: 'تصبح على خير', say: 'تِصْبَحْ عَلَى خِيرْ', tr: 'tisba7 3ala kheer' }, kw: { ar: 'تصبح على خير', say: 'تِصْبَحْ عَلَى خَيْرْ', tr: 'tisba7 3ala khair' }, msa: { ar: 'تصبح على خير', tr: 'tusbi7u 3alaa khayr' }, note: 'Reply: we inta min ahlu.' },
  { id: 'ad001', en: 'good', pic: 5397, eg: { ar: 'كويس', say: 'كْوَيِّسْ', tr: 'kwayyis' }, kw: { ar: 'زين', say: 'زَيْنْ', tr: 'zain' }, msa: { ar: 'جيد', tr: 'jayyid' }, note: 'Kuwaiti zain also means okay.' },
]

/** Reviews per day for the last 7 days (oldest first), demo numbers */

export const pictogramUrl = (id: number) => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`

/** Word ids that have your own recording (design phase demo) */
export const demoRecordings = new Set(['gr001', 'gr003', 'fd002', 'gr009'])
