import type { CollectionConfig } from 'payload'

import { adminsOnly, anyone } from '../access'
import { revalidatePages } from '../hooks/revalidate'
import { publishedField } from '../fields/published'

/**
 * Product categories, in the order the filter buttons appear on /products.
 * label = shown on each card, plural = filter button text.
 */
export const PRODUCT_CATEGORY_INFO = [
  { value: 'humanoid', label: 'Humanoid', plural: 'Humanoids' },
  { value: 'quadruped', label: 'Quadruped', plural: 'Quadrupeds' },
  { value: 'cobot', label: 'Cobot', plural: 'Cobots & arms' },
  { value: 'cleaning', label: 'Cleaning robot', plural: 'Cleaning' },
  { value: 'delivery', label: 'Delivery robot', plural: 'Delivery' },
  { value: 'lawn', label: 'Lawn mower', plural: 'Lawn mowing' },
  { value: 'companion', label: 'Companion robot', plural: 'Companion' },
  { value: 'amr', label: 'Mobile robot (AMR)', plural: 'AMRs & carriers' },
] as const

export const PRODUCT_CATEGORIES = PRODUCT_CATEGORY_INFO.map(({ label, value }) => ({ label, value }))

/** Robots we sell, shown on /products. */
export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Product', plural: 'Products' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'published', 'sortOrder'],
    group: 'Content',
  },
  access: {
    read: ({ req }) => (req.user ? true : { published: { equals: true } }),
    create: adminsOnly,
    update: adminsOnly,
    delete: adminsOnly,
  },
  defaultSort: 'sortOrder',
  hooks: revalidatePages(['products', 'cart']),
  fields: [
    { name: 'name', type: 'text', required: true, admin: { description: 'e.g. Unitree G1 EDU U8' } },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { position: 'sidebar', description: 'Short id for links, e.g. "g1-edu-u8". Lowercase, no spaces.' },
    },
    { name: 'category', type: 'select', required: true, options: [...PRODUCT_CATEGORIES] },
    { name: 'image', type: 'upload', relationTo: 'media', required: true },
    { name: 'description', type: 'textarea', required: true },
    {
      name: 'specs',
      label: 'Key specs (small tags)',
      type: 'array',
      maxRows: 6,
      fields: [{ name: 'text', type: 'text', required: true }],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'priceEUR',
          label: 'Price (EUR)',
          type: 'number',
          min: 0,
          admin: { description: 'Leave empty to show only "Enquire now". With a price, visitors can buy it online.' },
        },
        { name: 'priceUSD', label: 'Price (USD)', type: 'number', min: 0, admin: { description: 'Price for visitors paying in US dollars.' } },
      ],
    },
    publishedField,
    {
      name: 'sortOrder',
      label: 'Order',
      type: 'number',
      defaultValue: 100,
      admin: { position: 'sidebar', description: 'Lower numbers show first.' },
    },
  ],
}
