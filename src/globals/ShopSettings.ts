import type { GlobalConfig } from 'payload'

import { adminsOnly } from '../access'

/** Prices and options for online payment that are not tied to one product. */
export const ShopSettings: GlobalConfig = {
  slug: 'shop-settings',
  label: 'Shop settings',
  admin: { group: 'Orders' },
  access: { read: () => true, update: adminsOnly },
  hooks: {
    afterChange: [
      async ({ doc, req }) => {
        if (!req.context?.disableRevalidate) {
          try {
            const { revalidateTag } = await import('next/cache')
            revalidateTag('page:china-tour', { expire: 0 })
            revalidateTag('page:cart', { expire: 0 })
          } catch {}
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'collapsible',
      label: 'China tour',
      fields: [
        { name: 'tourName', label: 'Name shown in the cart', type: 'text', defaultValue: 'Rentobots China Tour · 1 seat' },
        {
          type: 'row',
          fields: [
            { name: 'tourSeatEUR', label: 'Seat price (EUR)', type: 'number', min: 0, admin: { description: 'Leave empty to hide "Reserve a seat".' } },
            { name: 'tourSeatUSD', label: 'Seat price (USD)', type: 'number', min: 0 },
          ],
        },
        { name: 'tourSeatsMax', label: 'Most seats in one order', type: 'number', defaultValue: 4, min: 1, max: 15 },
      ],
    },
  ],
}
