// Merges numbered translation files (i18n/_<code>-*.txt, lines "N|translation", N = index in
// i18n/_texts.json) into i18n/<code>.json. Existing entries in <code>.json are kept unless replaced.
import fs from 'node:fs'
const code = process.argv[2]
const { texts } = JSON.parse(fs.readFileSync('i18n/_texts.json', 'utf8'))
const file = `i18n/${code}.json`
const dict = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
let n = 0
for (const f of fs.readdirSync('i18n').filter((f) => f.startsWith(`_${code}-`) && f.endsWith('.txt')).sort()) {
  for (const line of fs.readFileSync(`i18n/${f}`, 'utf8').split(/\r?\n/)) {
    const m = /^(\d+)\|(.*)$/.exec(line)
    if (!m) continue
    const src = texts[Number(m[1])]
    if (src === undefined) { console.log('bad index', m[1]); continue }
    const want = (src.match(/<\/?\d+\/?>/g) || []).sort().join()
    const got = (m[2].match(/<\/?\d+\/?>/g) || []).sort().join()
    if (want !== got) console.log(`tag mismatch #${m[1]}: ${src}  =>  ${m[2]}`)
    dict[src] = m[2]; n++
  }
}
const sorted = Object.fromEntries(Object.entries(dict).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + '\n')
console.log(`${code}: ${n} lines merged, ${Object.keys(sorted).length} entries`)
