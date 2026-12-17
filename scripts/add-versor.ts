/**
 * One-off: add the Versor AMR-200 to Products (category "AMRs & carriers").
 * Safe to re-run: skips if the product already exists. Edit it in the admin afterwards.
 *
 *   npx payload run scripts/add-versor.ts
 */
import path from 'node:path'
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })
const SLUG = 'versor-amr-200'

const found = await payload.find({ collection: 'products', where: { slug: { equals: SLUG } }, limit: 1, overrideAccess: true })
if (found.docs[0]) {
  payload.logger.info('Versor AMR-200 already there — skipped.')
} else {
  const last = await payload.find({ collection: 'products', sort: '-sortOrder', limit: 1, overrideAccess: true })
  const image = await payload.create({
    collection: 'media',
    data: { alt: 'Versor AMR-200 all-terrain mobile robot carrying a crate on a factory floor', focalX: 55, focalY: 55 },
    filePath: path.join(process.cwd(), 'public', 'assets', 'img', 'products', 'versor-amr-200.webp'),
    context: { disableRevalidate: true },
  })
  await payload.create({
    collection: 'products',
    data: {
      name: 'Versor AMR-200',
      slug: SLUG,
      category: 'amr',
      image: image.id,
      description:
        'A rugged 4WD all-terrain mobile robot built as a carrier. It moves up to 175 kg station to station on factory floors, and handles rough tracks, slopes and narrow lanes outdoors.',
      specs: [
        { text: '175 kg payload' },
        { text: '7 hr runtime' },
        { text: '10 km/h max' },
        { text: '30° gradient' },
        { text: 'IP67 sealed' },
        { text: '700 mm wide' },
      ],
      published: true,
      sortOrder: (last.docs[0]?.sortOrder ?? 0) + 10,
    },
    context: { disableRevalidate: true },
  })
  payload.logger.info('Product added: Versor AMR-200')
}
process.exit(0)
