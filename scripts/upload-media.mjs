// Uploads the local /media photos (and their resized copies) to Vercel Blob, under the same
// file names Payload uses, so the online preview shows the same photos as this PC.
// Skips files that are already there.
//   BLOB_READ_WRITE_TOKEN=... node scripts/upload-media.mjs
import fs from 'node:fs'
import path from 'node:path'
import { head, put } from '@vercel/blob'

const token = process.env.BLOB_READ_WRITE_TOKEN
if (!token) throw new Error('BLOB_READ_WRITE_TOKEN missing')
const dir = path.resolve('media')
const types = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.gif': 'image/gif' }
const files = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile())
let up = 0, had = 0
for (const f of files) {
  try { await head(f, { token }); had++; continue } catch {}
  await put(f, fs.readFileSync(path.join(dir, f)), {
    access: 'public', token, addRandomSuffix: false, allowOverwrite: true,
    contentType: types[path.extname(f).toLowerCase()] || 'application/octet-stream',
  })
  up++
  if (up % 25 === 0) console.log(`${up} uploaded...`)
}
console.log(`done: ${up} uploaded, ${had} already there, ${files.length} files`)
