// Lists the English texts of every page and what each language still needs.
// Run with the dev server on (npm run dev), then: npm run i18n
//   i18n/_texts.json        all texts, in page order (source for translators)
//   i18n/_missing-<code>.json  texts not yet in i18n/<code>.json
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.SITE || 'http://localhost:3001'
const pages = fs.readdirSync('site').filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5))
const texts = new Map() // text -> first page
const scripts = new Set()
for (const p of pages) {
  const r = await fetch(`${BASE}/${p === 'index' ? '' : p}?i18n-texts`)
  if (!r.ok) { console.log('skip', p, r.status); continue }
  const j = await r.json()
  for (const t of j.texts) if (!texts.has(t)) texts.set(t, p)
  for (const s of j.scripts) scripts.add(s)
}
fs.mkdirSync('i18n', { recursive: true })
const all = [...texts.keys()]
fs.writeFileSync('i18n/_texts.json', JSON.stringify({ texts: all, scripts: [...scripts].filter((s) => !texts.has(s)) }, null, 1))
console.log(`${all.length} page texts, ${scripts.size} script strings`)
for (const f of fs.readdirSync('i18n').filter((f) => /^[a-z]{2}\.json$/.test(f))) {
  const dict = JSON.parse(fs.readFileSync(path.join('i18n', f), 'utf8'))
  const missing = all.filter((t) => !(t in dict))
  const code = f.slice(0, 2)
  fs.writeFileSync(`i18n/_missing-${code}.json`, JSON.stringify(missing, null, 1))
  console.log(`${code}: ${all.length - missing.length}/${all.length} translated, ${missing.length} missing`)
}
