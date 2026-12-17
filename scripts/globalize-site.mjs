// One-off: turns the India page templates in /site into the global (China-friendly) version.
// Self-hosted fonts, no WhatsApp (links open the contact box: WeChat / email / phone),
// and asset paths that work under language prefixes such as /zh/hire.
// Safe to run again: every step is idempotent.
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('site')
const escAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const COPY = [
  ['Enquire on WhatsApp', 'Enquire now'],
  ['Chat with Rentobots on WhatsApp', 'Contact Rentobots'],
  ['send them to us on WhatsApp', 'send them to us'],
  ['send it to us on WhatsApp', 'send it to us'],
  ['send it on WhatsApp', 'send it to us'],
  ['share your quote on WhatsApp', 'share your quote by WeChat or email'],
  ['Send your details on WhatsApp', 'Send us your details'],
  ['Send it to us on WhatsApp in one tap', 'Send it to us in one tap'],
  ['Send enquiry on WhatsApp', 'Send enquiry'],
  ['Send booking on WhatsApp', 'Send booking'],
  ['Send application on WhatsApp', 'Send application'],
  ['Call or WhatsApp', 'Call or WeChat'],
  ['WhatsApp or call to your contact', 'WeChat or call to your contact'],
  ['Message us on WhatsApp', 'Message us'],
  ['ask us on WhatsApp', 'ask us'],
  ['Chat on WhatsApp', 'Contact us'],
  ['Ask on WhatsApp', 'Ask us'],
  ['WhatsApp us', 'Contact us'],
  ['WhatsApp +91 70122 30818', 'Tel +91 70122 30818'],
]

for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
  const file = path.join(dir, f)
  let h = fs.readFileSync(file, 'utf8')
  // Fonts: local copies instead of Google (blocked in mainland China).
  h = h.replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\n?/g, '')
  h = h.replace(/<link [^>]*href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"[^>]*>/g, '<link rel="stylesheet" href="/assets/fonts/fonts.css">')
  // Static WhatsApp links -> contact box, keeping any prefilled message.
  h = h.replace(/href="https:\/\/wa\.me\/\d+(?:\?text=([^"]*))?"(?: target="_blank")?(?: rel="noopener(?: noreferrer)?")?/g, (_, t) => {
    const msg = t ? decodeURIComponent(t.replace(/&amp;/g, '&')) : ''
    return `href="#contact" data-contact="${escAttr(msg)}"`
  })
  for (const [a, b] of COPY) h = h.split(a).join(b)
  // Root-relative assets, so /zh/products still finds /assets/...
  h = h.replace(/(["'(])assets\//g, '$1/assets/')
  fs.writeFileSync(file, h)
  const left = (h.match(/whatsapp|wa\.me/gi) || []).length
  console.log(f.padEnd(36), left ? `${left} WhatsApp mention(s) left` : 'ok')
}
