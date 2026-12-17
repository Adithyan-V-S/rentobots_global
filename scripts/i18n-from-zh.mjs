// Builds i18n/<code>.json from numbered files that use the same line numbers as the Chinese
// source files: i18n/_zh-N.txt <-> i18n/_<code>-N.txt and i18n/_scripts-zh.txt <-> i18n/_scripts-<code>.txt.
// The English text of each line is found through zh.json (Chinese -> English).
//   node scripts/i18n-from-zh.mjs es
import fs from 'node:fs'

const code = process.argv[2]
const zh = JSON.parse(fs.readFileSync('i18n/zh.json', 'utf8'))
const enOf = new Map() // Chinese -> [English keys]
for (const [en, t] of Object.entries(zh)) enOf.set(t, [...(enOf.get(t) || []), en])

// Labels whose key lost its form field placeholder ("<0>City</0> <1/>" -> "City").
const unwrap = (s) => {
  const m = /^<0>([\s\S]*)<\/0>\s?<(\d+)\/>$/.exec(s)
  return m ? m[1].replace(/<(\/?)(\d+)(\/?)>/g, (_, a, i, b) => `<${a}${i - 1}${b}>`).trim() : s
}
const read = (f) => {
  const m = new Map()
  if (!fs.existsSync(f)) return m
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const x = /^(\d+)\|(.*)$/.exec(line)
    if (x) m.set(x[1], x[2])
  }
  return m
}

const out = {}
let n = 0, lost = 0
const pairs = fs.readdirSync('i18n').filter((f) => /^_zh-\d+\.txt$/.test(f)).map((f) => [f, f.replace('_zh-', `_${code}-`)])
pairs.push(['_scripts-zh.txt', `_scripts-${code}.txt`])
for (const [zf, xf] of pairs) {
  const zl = read(`i18n/${zf}`), xl = read(`i18n/${xf}`)
  for (const [i, x] of xl) {
    const z = zl.get(i)
    const keys = z !== undefined ? enOf.get(z) || enOf.get(unwrap(z)) : undefined
    if (!keys) { lost++; console.log(`no English for ${xf} #${i}`); continue }
    for (const k of keys) {
      const want = (k.match(/<\/?\d+\/?>/g) || []).sort().join()
      let v = x
      if ((v.match(/<\/?\d+\/?>/g) || []).sort().join() !== want) v = unwrap(v)
      if ((v.match(/<\/?\d+\/?>/g) || []).sort().join() !== want) { console.log(`tag mismatch ${xf} #${i}: ${k} => ${x}`); continue }
      out[k] = v; n++
    }
  }
}
// Extras not in the numbered files.
const extra = `i18n/_extra-${code}.json`
if (fs.existsSync(extra)) Object.assign(out, JSON.parse(fs.readFileSync(extra, 'utf8')))
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(`i18n/${code}.json`, JSON.stringify(sorted, null, 1) + '\n')
console.log(`${code}: ${Object.keys(sorted).length} entries (${n} from lines, ${lost} lines without English)`)
