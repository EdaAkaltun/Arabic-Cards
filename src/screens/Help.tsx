import { PageHeader, Panel } from '../components/ui'

const key = [
  ['2', 'ء', 'hamza, the catch in “uh-oh”'],
  ['3', 'ع', '3ayn, squeezed from the throat'],
  ['7', 'ح', 'breathy h, like fogging a mirror'],
  ['kh', 'خ', 'like Scottish “loch”'],
  ['gh', 'غ', 'a gargled r, like French r'],
  ['sh', 'ش', 'as in “ship”'],
  ['q', 'ق', 'deep k from the back of the throat'],
  ['ch', 'چ', 'as in “chair” (Kuwaiti k)'],
  ['g', 'ج / ق', 'hard g: Egyptian ج, Kuwaiti ق'],
  ['aa, ii, uu', '', 'doubled vowels are long'],
]
const shifts = [
  ['ق', 'glottal stop (2)', 'g', 'q'],
  ['ج', 'g', 'y (often)', 'j'],
  ['ك', 'k', 'ch (often)', 'k'],
]

export default function Help() {
  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-8">
      <PageHeader title="Help" />
      <div className="flex flex-col gap-5">
        <Panel title="Transliteration key">
          <table className="mt-2 w-full border-collapse text-left">
            <thead>
              <tr className="text-[15px] text-ink-soft">
                <th className="py-2 font-normal">Letters</th>
                <th className="py-2 font-normal">Arabic</th>
                <th className="py-2 font-normal">Sound</th>
              </tr>
            </thead>
            <tbody>
              {key.map(([l, a, s]) => (
                <tr key={l} className="border-t border-line">
                  <td className="py-2.5 font-bold" translate="no">
                    {l}
                  </td>
                  <td lang="ar" dir="rtl" className="py-2.5 text-left font-ar text-[22px]">
                    {a}
                  </td>
                  <td className="py-2.5">{s}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="How the dialects shift sounds">
          <table className="mt-2 w-full border-collapse text-left">
            <thead>
              <tr className="text-[15px] text-ink-soft">
                <th className="py-2 font-normal">Letter</th>
                <th className="py-2 font-normal text-eg">Egyptian</th>
                <th className="py-2 font-normal text-kw">Kuwaiti</th>
                <th className="py-2 font-normal">MSA</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map(([a, eg, kw, msa]) => (
                <tr key={a} className="border-t border-line">
                  <td lang="ar" dir="rtl" className="py-2.5 text-left font-ar text-[24px]">
                    {a}
                  </td>
                  <td className="py-2.5">{eg}</td>
                  <td className="py-2.5">{kw}</td>
                  <td className="py-2.5">{msa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Keyboard">
          <p className="m-0">Space shows the answer. 1, 2, 3 and 4 rate it. P plays the audio again.</p>
        </Panel>
        <p className="m-0 text-[13px] text-ink-soft">
          Pictographic symbols used are the property of the Government of Aragón and have been created by Sergio Palao for ARASAAC (
          <a className="underline hover:text-ink" href="https://arasaac.org">
            arasaac.org
          </a>
          ), that distribute them under Creative Commons License BY-NC-SA.
        </p>
      </div>
    </div>
  )
}
