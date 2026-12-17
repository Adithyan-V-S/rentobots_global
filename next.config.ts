import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
  // The page templates in /site are read at runtime; make sure they ship with the server.
  outputFileTracingIncludes: {
    '/[[...slug]]': ['./site/**/*', './i18n/*.json'],
  },
  poweredByHeader: false,
  async redirects() {
    // Other addresses of the same site (e.g. "rentobots.com,new.rentobots.com") are sent to the
    // main address in NEXT_PUBLIC_SITE_URL, so the site and its admin login live on one address.
    const main = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '')
    const others = (process.env.REDIRECT_HOSTS || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter((h) => h && main && h !== new URL(main).host)
    return [
      ...others.map((host) => ({
        source: '/:path*',
        has: [{ type: 'host' as const, value: host.replace(/\./g, '\\.') }],
        destination: `${main}/:path*`,
        permanent: true,
      })),
      // Old links (/case-studies.html) go to the clean URL (/case-studies), like the current site.
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/:page([a-z0-9-]+).html', destination: '/:page', permanent: true },
    ]
  },
  async headers() {
    return [
      {
        source: '/assets/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
