import fs from 'node:fs'
import path from 'node:path'
import { parseDocument } from 'htmlparser2'
import { decodeHTML } from 'entities'

import { CONTACT } from './contact'

/**
 * Languages for the global site (rentobots.cn).
 *
 * Pages are written in English (/site). For another language the finished English page is
 * translated here, on the server, from a dictionary in /i18n/<code>.json
 * ({ "English text": "translation" }). Only the translation is shown (no English
 * subtitle). Text with no translation yet
 * simply stays in English, so a half-finished dictionary never breaks a page.
 *
 * URLs: English has no prefix (/products), other languages do (/zh/products).
 * Run `npm run i18n` (dev server running) to list texts that still need translating.
 */

export type Locale = { code: string; label: string; html: string; rtl?: boolean }

export const LOCALES: Locale[] = [
  { code: 'en', label: 'English', html: 'en' },
  { code: 'zh', label: '简体中文', html: 'zh-CN' },
  { code: 'ja', label: '日本語', html: 'ja' },
  { code: 'ko', label: '한국어', html: 'ko' },
  { code: 'es', label: 'Español', html: 'es' },
  { code: 'fr', label: 'Français', html: 'fr' },
  { code: 'de', label: 'Deutsch', html: 'de' },
  { code: 'ar', label: 'العربية', html: 'ar', rtl: true },
]

const I18N_DIR = path.join(process.cwd(), 'i18n')
const DEV = process.env.NODE_ENV === 'development'

type Dict = Record<string, string>
const dictCache = new Map<string, Dict>()

export function loadDict(code: string): Dict | null {
  if (code === 'en') return {}
  if (!DEV && dictCache.has(code)) return dictCache.get(code)!
  const file = path.join(I18N_DIR, `${code}.json`)
  if (!fs.existsSync(file)) return null
  const dict = { ...(JSON.parse(fs.readFileSync(file, 'utf8')) as Dict), ...shopDict(code) }
  dictCache.set(code, dict)
  return dict
}

/** Shop / cart / order-page texts for one language (i18n/shop.json), also sent to cart.js. */
function shopDict(code: string): Dict {
  const file = path.join(I18N_DIR, 'shop.json')
  if (!fs.existsSync(file)) return {}
  const all = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Dict | string>
  const d = all[code]
  return d && typeof d === 'object' ? d : {}
}

/** Languages that can be shown: English plus every language that has a dictionary file. */
export function availableLocales() {
  return LOCALES.filter((l) => l.code === 'en' || fs.existsSync(path.join(I18N_DIR, `${l.code}.json`)))
}

// ---------- helpers ----------

const escText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (s: string) => escText(s).replace(/"/g, '&quot;')
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
/** Worth translating: has letters outside {{template holes}} and placeholders. */
const hasWords = (k: string) => /\p{L}{2,}/u.test(k.replace(/\{\{[^}]*\}\}/g, '').replace(/<\/?\d+\/?>/g, ''))

/** Apply `fn` only to the parts of the page outside <script> and <style>. */
function outsideScripts(html: string, fn: (part: string) => string) {
  return html
    .split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join('')
}

// ---------- finding the pieces of text ----------

/* eslint-disable @typescript-eslint/no-explicit-any */
type Node = any

const SKIP = new Set(['script', 'style', 'svg', 'noscript', 'head', 'textarea', 'select', 'iframe', 'video', 'audio', 'canvas', 'code', 'pre', 'title'])
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'label'])
// Form fields (input) are not part of a text piece: "Event date <input>" translates only the label.
const ATOMS = new Set(['br', 'wbr', 'img', 'svg'])
const TRANSLATED_ATTRS = ['alt', 'placeholder', 'aria-label', 'title']

const noTranslate = (n: Node) =>
  n.attribs && (n.attribs.translate === 'no' || /\bnotranslate\b/.test(n.attribs.class || ''))
/** Inline tags styled as blocks (display: block / flex ...) are treated as blocks. */
const styledAsBlock = (n: Node) => /display:\s*(block|flex|grid|inline-flex|inline-block|list-item)/.test(n.attribs?.style || '')

function inlineish(n: Node): boolean {
  if (n.type === 'text') return true
  if (n.type !== 'tag') return false
  if (ATOMS.has(n.name)) return true
  if (!INLINE.has(n.name) || noTranslate(n) || styledAsBlock(n)) return false
  return (n.children || []).every(inlineish)
}

type Unit = { start: number; end: number; key: string; tags: { open?: string; close?: string; atom?: string }[]; option?: boolean }

/** End of the opening tag that starts at `i` (skips '>' inside quoted attribute values). */
function openTagEnd(html: string, i: number) {
  let q = ''
  for (let j = i; j < html.length; j++) {
    const c = html[j]
    if (q) { if (c === q) q = '' }
    else if (c === '"' || c === "'") q = c
    else if (c === '>') return j
  }
  return html.length - 1
}

function findUnits(html: string): Unit[] {
  const doc = parseDocument(html, { withStartIndices: true, withEndIndices: true, decodeEntities: true })
  const units: Unit[] = []

  const makeUnit = (run: Node[]) => {
    // Drop blank text at both ends; then if one element wraps everything, use its inside.
    const trim = (r: Node[]) => {
      let a = 0, b = r.length
      while (a < b && r[a].type === 'text' && !r[a].data.trim()) a++
      while (b > a && r[b - 1].type === 'text' && !r[b - 1].data.trim()) b--
      return r.slice(a, b)
    }
    run = trim(run)
    while (run.length === 1 && run[0].type === 'tag' && !ATOMS.has(run[0].name) && run[0].children?.length) run = trim(run[0].children)
    if (!run.length) return
    // Several links/labels side by side with no text between them (menus, chips): one piece each.
    const els = run.filter((n) => n.type === 'tag' && !ATOMS.has(n.name))
    if (els.length > 1 && run.every((n) => n.type === 'tag' || (n.type === 'text' && !n.data.trim()))) {
      for (const n of run) if (n.type === 'tag' && !ATOMS.has(n.name)) makeUnit([n])
      return
    }
    const tags: Unit['tags'] = []
    const ser = (n: Node): string => {
      if (n.type === 'text') return n.data
      if (n.type !== 'tag') return ''
      if (ATOMS.has(n.name)) { tags.push({ atom: html.slice(n.startIndex, n.endIndex + 1) }); return `<${tags.length - 1}/>` }
      const i = tags.length
      tags.push({ open: html.slice(n.startIndex, openTagEnd(html, n.startIndex) + 1), close: `</${n.name}>` })
      return `<${i}>${(n.children || []).map(ser).join('')}</${i}>`
    }
    const key = norm(run.map(ser).join(''))
    if (!hasWords(key)) return
    let start = run[0].startIndex, end = run[run.length - 1].endIndex + 1
    const raw = html.slice(start, end)
    start += raw.length - raw.trimStart().length
    end -= raw.length - raw.trimEnd().length
    units.push({ start, end, key, tags })
  }

  const walk = (container: Node) => {
    let run: Node[] = []
    const flush = () => { if (run.length) makeUnit(run); run = [] }
    for (const c of container.children || []) {
      if (c.type === 'tag' && c.name === 'option') {
        flush()
        const key = norm((c.children || []).filter((t: Node) => t.type === 'text').map((t: Node) => t.data).join(''))
        if (hasWords(key) && c.children?.length) {
          const f = c.children[0], l = c.children[c.children.length - 1]
          units.push({ start: f.startIndex, end: l.endIndex + 1, key, tags: [], option: true })
        }
        continue
      }
      if (inlineish(c)) { run.push(c); continue }
      flush()
      if (c.type === 'tag' && !SKIP.has(c.name) && !noTranslate(c)) walk(c)
    }
    flush()
  }
  walk(doc)
  return units
}

/** Rebuild a translation, putting the original tags back in place of <0>…</0> and <1/>. */
function rebuild(tr: string, tags: Unit['tags']) {
  return tr
    .split(/(<\/?\d+\/?>)/)
    .map((p, i) => {
      if (i % 2 === 0) return escText(p)
      const m = /^<(\/?)(\d+)(\/?)>$/.exec(p)!
      const t = tags[Number(m[2])]
      if (!t) return ''
      if (t.atom) return t.atom
      return m[1] ? t.close : t.open
    })
    .join('')
}

/** String literals in the page's own scripts (labels, messages shown by JS). */
function scriptStrings(html: string) {
  const out = new Set<string>()
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/src=|ld\+json/.test(attrs)) continue
    for (const m of body.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
      let s = m[1] ?? m[2]
      try { s = m[1] !== undefined ? s.replace(/\\(.)/g, '$1') : JSON.parse(`"${s}"`) } catch { continue }
      s = norm(s)
      if (hasWords(s) && !/[;#{}]|px\b|^https?:|^\/|\.(webp|jpe?g|png|svg)$/.test(s)) out.add(s)
    }
  }
  // Captions a script swaps in from data attributes (home page slideshow).
  for (const m of html.matchAll(/\sdata-[ktg]="([^"]*)"/g)) {
    const s = norm(decodeHTML(m[1]))
    if (hasWords(s)) out.add(s)
  }
  return [...out]
}

const HEAD_META = /<meta (name|property)="(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)" content="([^"]*)">/g

/** Every text of a finished English page that can be translated (used by `npm run i18n`). */
export function collectTexts(html: string) {
  const texts = new Set<string>()
  const title = /<title>([\s\S]*?)<\/title>/.exec(html)
  if (title) texts.add(norm(decodeHTML(title[1])))
  for (const m of html.matchAll(HEAD_META)) texts.add(norm(decodeHTML(m[3])))
  outsideScripts(html, (part) => {
    for (const m of part.matchAll(/\s(alt|placeholder|aria-label|title)="([^"{}]*)"/g)) {
      const v = norm(decodeHTML(m[2]))
      if (hasWords(v)) texts.add(v)
    }
    return part
  })
  for (const u of findUnits(html)) texts.add(u.key)
  return { texts: [...texts].filter(hasWords), scripts: scriptStrings(html) }
}

// ---------- the global site (all languages) ----------

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001').replace(/\/$/, '')
const PUBLIC_HOST = process.env.PUBLIC_HOST || 'rentobots.cn'
const pagePath = (page: string, code: string) => {
  const p = page === 'index' ? '' : `/${page}`
  return code === 'en' ? p || '/' : `/${code}${p}`
}

const GLOBE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"></path></svg>'
const CHEVRON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>'

function languageMenus(page: string, lang: Locale, heading: string) {
  const locs = availableLocales()
  const links = (cls = '') =>
    locs
      .map((l) => `<a${cls} href="${pagePath(page, l.code)}" hreflang="${l.html}" lang="${l.html}"${l.code === lang.code ? ' aria-current="true"' : ''} data-lang="${l.code}">${l.label}</a>`)
      .join('')
  const desktop = `<div class="rb-dd rb-lang notranslate" translate="no"><button type="button" class="rb-dd-btn" aria-expanded="false" aria-label="Language">${GLOBE}<span>${lang.code.toUpperCase()}</span>${CHEVRON}</button><div class="rb-dd-menu">${links()}</div></div>`
  const mobile = `<div class="rb-lang-m notranslate" translate="no"><div class="rb-lang-m-h">${GLOBE}<span>${escText(heading)}</span></div><div class="rb-lang-m-list">${links()}</div></div>`
  return { desktop, mobile }
}

function contactBox() {
  const c = CONTACT
  const tel = c.phone.replace(/[^+\d]/g, '')
  const wa = c.whatsapp.replace(/\D/g, '')
  return `<dialog id="rb-contact" class="rb-contact" aria-labelledby="rb-contact-h">
<form method="dialog" class="rb-contact-x"><button aria-label="Close">×</button></form>
<h2 id="rb-contact-h">Contact Rentobots</h2>
<p class="rb-contact-sub">Choose how you would like to reach us. We reply within one working day.</p>
<div class="rb-contact-msg" hidden><div class="rb-contact-lbl">Your message</div><pre></pre><button type="button" class="rb-contact-copy" data-copy="msg">Copy message</button></div>
<div class="rb-contact-grid">
<div class="rb-contact-card"><div class="rb-contact-lbl">WhatsApp</div><div class="rb-contact-val notranslate" translate="no">${escText(c.whatsapp)}</div><a class="rb-contact-go rb-contact-wa" data-wa="${wa}" href="https://wa.me/${wa}" target="_blank" rel="noopener">Chat on WhatsApp</a></div>
<div class="rb-contact-card"><div class="rb-contact-lbl">WeChat</div><div class="rb-contact-val notranslate" translate="no">${escText(c.wechat)}</div>${c.wechatQr ? `<img src="${escAttr(c.wechatQr)}" alt="WeChat QR code" width="148" height="148">` : ''}<button type="button" class="rb-contact-copy" data-copy="wechat" data-value="${escAttr(c.wechat)}">Copy WeChat ID</button></div>
<div class="rb-contact-card"><div class="rb-contact-lbl">Email</div><div class="rb-contact-val notranslate" translate="no">${escText(c.email)}</div><a class="rb-contact-go" data-mail="${escAttr(c.email)}" href="mailto:${escAttr(c.email)}">Write an email</a></div>
<div class="rb-contact-card"><div class="rb-contact-lbl">Phone</div><div class="rb-contact-val notranslate" translate="no">${escText(c.phone)}</div><a class="rb-contact-go" href="tel:${tel}">Call us</a></div>
</div>
<span hidden class="rb-contact-copied">Copied</span>
</dialog>`
}

export function localize(html: string, page: string, code: string) {
  const lang = LOCALES.find((l) => l.code === code) || LOCALES[0]
  const dict = loadDict(lang.code) || {}
  const tr = (k: string) => {
    const t = dict[k]
    return t && t !== k ? t : null
  }
  // Root-relative asset paths (photos from the admin panel are saved as "assets/..."),
  // so /zh/hire still finds /assets/...
  html = html.replace(/(["'(])assets\//g, '$1/assets/')

  // The contact box (WhatsApp / WeChat / email / phone) and the cart; translated with the page.
  html = html.replace(
    /<\/body>(?![\s\S]*<\/body>)/,
    `${contactBox()}\n<script src="/assets/js/global.js?v=3" defer></script>\n<script src="/assets/js/cart.js?v=1" defer></script>\n</body>`,
  )

  // 1. Translate the body text (translation only, no English subtitle).
  if (lang.code !== 'en') {
    // Attributes first (alt text, placeholders, labels): translation only.
    html = outsideScripts(html, (part) =>
      part.replace(/(\s(?:alt|placeholder|aria-label|title)=")([^"{}]*)"/g, (all, pre: string, v: string) => {
        const t = tr(norm(decodeHTML(v)))
        return t ? `${pre}${escAttr(t)}"` : all
      }),
    )
    const units = findUnits(html).sort((a, b) => b.start - a.start)
    for (const u of units) {
      const t = tr(u.key)
      if (!t) continue
      const out = u.option ? escText(t.replace(/<\/?\d+\/?>/g, '')) : rebuild(t, u.tags)
      html = html.slice(0, u.start) + out + html.slice(u.end)
    }
    // Page title and descriptions (for search engines and link previews).
    html = html.replace(/<title>([\s\S]*?)<\/title>/, (all, t: string) => {
      const x = tr(norm(decodeHTML(t)))
      return x ? `<title>${escText(x)}</title>` : all
    })
    html = html.replace(HEAD_META, (all, a: string, n: string, v: string) => {
      const x = tr(norm(decodeHTML(v)))
      return x ? `<meta ${a}="${n}" content="${escAttr(x)}">` : all
    })
    // Labels made by the page's scripts (booking form, case-study pop-ups ...): used by rb.js
    // and global.js to translate text that appears after the page has loaded.
    const js: Dict = { ...shopDict(lang.code) } // cart.js is a separate file, so its texts are always sent
    for (const s of scriptStrings(html)) {
      const t = tr(s)
      if (t) js[s] = t
    }
    html = html.replace(
      '</head>',
      `<script>window.RB_I18N=${JSON.stringify({ lang: lang.code, t: js }).replace(/</g, '\\u003c')}</script>\n</head>`,
    )
    // Links stay in the chosen language.
    html = outsideScripts(html, (part) =>
      part.replace(/href="\/(?!\/|assets\/|api\/|admin|_next\/)([^"]*)"/g, (_, rest: string) =>
        `href="/${lang.code}${rest && !rest.startsWith('#') ? '/' + rest : rest}"`,
      ),
    )
    // Instagram and Facebook are blocked in mainland China.
    if (lang.code === 'zh') {
      html = html.replace(/<a [^>]*href="https:\/\/www\.(?:instagram|facebook)\.com[^"]*"[^>]*>[\s\S]*?<\/a>\n?/g, '')
    }
  }

  // 2. Language, addresses and menus (every language, English included).
  html = html.replace(/<html lang="[^"]*"/, `<html lang="${lang.html}"${lang.rtl ? ' dir="rtl"' : ''}`)
  const here = SITE + pagePath(page, lang.code)
  const alternates = availableLocales()
    .map((l) => `<link rel="alternate" hreflang="${l.html}" href="${SITE + pagePath(page, l.code)}">`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${SITE + pagePath(page, 'en')}">`)
    .join('\n')
  html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${here}">\n${alternates}`)
  html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${here}">`)
  html = html.split('>www.rentobots.com<').join(`>${PUBLIC_HOST}<`)
  html = html.split('https://www.rentobots.com').join(SITE)
  html = html.split('www.rentobots.com').join(PUBLIC_HOST) // address shown in page text

  const menus = languageMenus(page, lang, tr('Language') || 'Language')
  html = html.replace(/(<nav class="rb-nav"[\s\S]*?)(<a class="rb-btn")/g, `$1${menus.desktop}\n$2`)
  // Find the phone menu by its <details class="rb-mnav"> wrapper: its aria-label is already translated here.
  html = html.replace(/(<details class="rb-mnav"[\s\S]*?)(<a class="rb-btn")/g, `$1${menus.mobile}\n$2`)

  html = html.replace('</head>', '<link rel="stylesheet" href="/assets/css/global.css?v=4">\n</head>')
  return html
}
