import { CheckoutError, createOrder } from '@/site/shop'

/** Turns the visitor's cart into an order. Prices are looked up on the server. */
export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Could not read the order.' }, { status: 400 })
  }
  try {
    return Response.json(await createOrder((body || {}) as Parameters<typeof createOrder>[0]))
  } catch (e) {
    if (e instanceof CheckoutError) return Response.json({ error: e.message }, { status: 400 })
    console.error('checkout failed', e)
    return Response.json({ error: 'Something went wrong. Please try again or contact us.' }, { status: 500 })
  }
}
