import { publicOrder } from '@/site/shop'

/** One order, for its customer (needs the private key from the order link). */
export async function GET(req: Request) {
  const u = new URL(req.url)
  const o = await publicOrder(u.searchParams.get('n') || '', u.searchParams.get('k') || '')
  if (!o) return Response.json({ error: 'Order not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  return Response.json(o, { headers: { 'Cache-Control': 'no-store' } })
}
