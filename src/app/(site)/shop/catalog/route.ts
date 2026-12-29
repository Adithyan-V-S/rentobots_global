import { getCatalog } from '@/site/shop'

/** Things that can be bought online, with prices (used by the cart script). */
export async function GET() {
  return Response.json(await getCatalog(), { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } })
}
