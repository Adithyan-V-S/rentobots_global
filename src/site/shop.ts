import crypto from 'node:crypto'
import { getPayload } from 'payload'
import config from '@payload-config'

import type { Media } from '../payload-types'
import { CURRENCIES } from '../collections/Orders'

/**
 * The website shop: which things can be bought online and at what price,
 * turning a cart into an order, and showing an order to its customer.
 * Prices always come from the admin here; the browser only sends ids and quantities.
 */

export type Currency = (typeof CURRENCIES)[number]
type Priced = { name: string; eur: number | null; usd: number | null; img?: string; url?: string; max: number }
export type Catalog = { products: Record<string, Priced>; tour: Priced | null }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
const mediaUrl = (m: unknown) => {
  const x = m && typeof m === 'object' ? (m as Media) : null
  const u = x ? x.sizes?.card?.url || x.url || '' : ''
  // Our own uploads become "/api/media/..."; Vercel Blob (CDN) addresses stay as they are.
  return u.replace(/^https?:\/\/[^/]+(\/api\/media\/)/, '$1')
}

export async function getCatalog(): Promise<Catalog> {
  const payload = await getPayload({ config })
  const [{ docs }, shop] = await Promise.all([
    payload.find({ collection: 'products', where: { published: { equals: true } }, depth: 1, limit: 500, overrideAccess: false }),
    payload.findGlobal({ slug: 'shop-settings' }),
  ])
  const products: Record<string, Priced> = {}
  for (const p of docs) {
    const eur = num(p.priceEUR), usd = num(p.priceUSD)
    if (eur || usd) products[p.slug] = { name: p.name, eur, usd, img: mediaUrl(p.image), url: `/products#${p.slug}`, max: 10 }
  }
  const te = num(shop.tourSeatEUR), tu = num(shop.tourSeatUSD)
  const tour = te || tu ? { name: shop.tourName || 'Rentobots China Tour · 1 seat', eur: te, usd: tu, url: '/china-tour', max: shop.tourSeatsMax || 4 } : null
  return { products, tour }
}

export type CheckoutInput = {
  currency?: string
  items?: { type?: string; id?: string; qty?: number }[]
  customer?: Record<string, unknown>
  website?: string // honeypot: real visitors never fill it
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class CheckoutError extends Error {}

export async function createOrder(input: CheckoutInput) {
  if (input.website) throw new CheckoutError('Could not send the order.')
  const currency = (CURRENCIES as readonly string[]).includes(input.currency || '') ? (input.currency as Currency) : 'EUR'
  const key = currency === 'EUR' ? 'eur' : 'usd'
  const cat = await getCatalog()

  const items: { kind: 'product' | 'tour'; name: string; qty: number; unitPrice: number; ref: string }[] = []
  for (const it of (input.items || []).slice(0, 50)) {
    const entry = it.type === 'tour' ? cat.tour : it.type === 'product' && it.id ? cat.products[it.id] : null
    const price = entry?.[key]
    if (!entry || !price) throw new CheckoutError('Some items in your cart are no longer available. Please check your cart.')
    const qty = Math.min(entry.max, Math.max(1, Math.floor(Number(it.qty) || 1)))
    items.push({ kind: it.type === 'tour' ? 'tour' : 'product', name: entry.name, qty, unitPrice: price, ref: it.type === 'tour' ? 'china-tour' : String(it.id) })
  }
  if (!items.length) throw new CheckoutError('Your cart is empty.')

  const c = input.customer || {}
  const customer = {
    name: str(c.name, 120),
    email: str(c.email, 200),
    phone: str(c.phone, 40),
    company: str(c.company, 160),
    vatId: str(c.vatId, 40),
    country: str(c.country, 80),
    address: str(c.address, 600),
    notes: str(c.notes, 2000),
  }
  if (!customer.name) throw new CheckoutError('Please enter your name.')
  if (!EMAIL.test(customer.email)) throw new CheckoutError('Please enter a valid email address.')
  if (!customer.country) throw new CheckoutError('Please enter your country.')

  const payload = await getPayload({ config })
  const order = await payload.create({
    collection: 'orders',
    overrideAccess: true,
    data: { status: 'pending', source: 'website', currency, items, ...customer },
  })
  return { number: order.number as string, token: order.token as string }
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/** What the customer may see of their order (only with the right private key). */
export async function publicOrder(number: string, token: string) {
  if (!number || !/^[a-f0-9]{32}$/.test(token)) return null
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'orders', where: { number: { equals: number } }, limit: 1, overrideAccess: true, depth: 0 })
  const o = docs[0]
  if (!o || !o.token || !same(o.token, token)) return null
  return {
    number: o.number,
    status: o.status,
    currency: o.currency,
    total: o.total,
    createdAt: o.createdAt,
    name: o.name,
    items: (o.items || []).map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice })),
  }
}
