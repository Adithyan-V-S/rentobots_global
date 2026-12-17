import { unstable_cache } from 'next/cache'

import { pageExists, renderPage } from '@/site/render'
import { availableLocales, collectTexts, localize } from '@/site/i18n'

/**
 * Serves every public page ("/", "/case-studies", "/zh/products", ...).
 * English has no prefix; other languages start with their code (/zh, /ja ...).
 * Each page is built once per language and cached; editing content in the admin panel
 * marks only the affected page stale (see hooks/revalidate.ts).
 */

const build = async (name: string, lang: string) => localize(await renderPage(name), name, lang)

const cachedPage = (name: string, lang: string) =>
  process.env.NODE_ENV === 'development'
    ? build(name, lang) // always fresh while developing
    : unstable_cache(
        () => build(name, lang),
        // Each deployment starts with a fresh cache, so a new release never shows old copies.
        ['page', name, lang, process.env.VERCEL_DEPLOYMENT_ID || process.env.BUILD_ID || 'local'],
        // Edits refresh pages instantly via tags; the hourly refresh is only a safety net.
        { tags: [`page:${name}`, 'site'], revalidate: 3600 },
      )()

const HTML_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600',
}

export async function GET(req: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  let parts = (await params).slug || []
  let lang = 'en'
  if (parts.length && parts[0] !== 'en' && availableLocales().some((l) => l.code === parts[0])) {
    lang = parts[0]
    parts = parts.slice(1)
  }
  const name = parts.length === 0 ? 'index' : parts.length === 1 ? parts[0] : ''

  if (name && name !== '404' && (await pageExists(name))) {
    // Developer helper for `npm run i18n`: the texts of this page that can be translated.
    if (process.env.NODE_ENV === 'development' && new URL(req.url).searchParams.has('i18n-texts')) {
      return Response.json(collectTexts(localize(await renderPage(name), name, 'en')))
    }
    return new Response(await cachedPage(name, lang), { headers: HTML_HEADERS })
  }
  return new Response(await cachedPage('404', lang), {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
