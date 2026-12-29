import crypto from 'node:crypto'
import type { CollectionConfig } from 'payload'

import { adminsOnly } from '../access'

const clean = (u?: string) => (u ? u.trim().replace(/\/+$/, '') : '')
const SITE = clean(process.env.NEXT_PUBLIC_SITE_URL) || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3001')

/** Order number like "RB-261229-7K3Q" (date + 4 random letters/digits, no look-alike characters). */
export function newOrderNumber(d = new Date()) {
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, '')
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const rnd = Array.from(crypto.randomBytes(4), (b) => abc[b % abc.length]).join('')
  return `RB-${ymd}-${rnd}`
}

/** The customer's private link to see (and later pay) the order. */
export const orderLink = (number: string, token: string, site = SITE) => `${site}/order?n=${encodeURIComponent(number)}&k=${token}`

export const ORDER_STATUSES = [
  { label: 'Awaiting payment', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Delivered / done', value: 'fulfilled' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Refunded', value: 'refunded' },
] as const

export const CURRENCIES = ['EUR', 'USD'] as const

/**
 * Orders: from the website cart (products, tour seats) or made by the team in the admin
 * (rentals, quotes). Every order has a private link the customer opens to see it and,
 * once online payment is switched on, to pay. Only admins can see or change orders;
 * the website creates them through /shop/checkout, which looks up the real prices itself.
 */
export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: { singular: 'Order', plural: 'Orders' },
  admin: {
    useAsTitle: 'number',
    defaultColumns: ['number', 'status', 'name', 'email', 'total', 'currency', 'createdAt'],
    group: 'Orders',
    listSearchableFields: ['number', 'name', 'email', 'phone', 'company'],
    description:
      'For a rental or a quoted job: create an order here with the customer and the items, save it, then send the customer the "Customer link".',
  },
  access: { create: adminsOnly, read: adminsOnly, update: adminsOnly, delete: adminsOnly },
  defaultSort: '-createdAt',
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        if (operation === 'create') {
          data.number = data.number || newOrderNumber()
          data.token = data.token || crypto.randomBytes(16).toString('hex')
          data.source = data.source || 'admin'
        }
        const items = (data.items || []) as { qty?: number; unitPrice?: number }[]
        const cents = items.reduce((s, it) => s + Math.round((it.unitPrice || 0) * 100) * Math.max(1, Math.floor(it.qty || 1)), 0)
        data.total = cents / 100
        if (data.status === 'paid' && !data.paidAt) data.paidAt = new Date().toISOString()
        return data
      },
    ],
  },
  fields: [
    { name: 'number', label: 'Order number', type: 'text', unique: true, index: true, admin: { readOnly: true, position: 'sidebar', description: 'Made automatically.' } },
    { name: 'status', type: 'select', required: true, defaultValue: 'pending', options: [...ORDER_STATUSES], admin: { position: 'sidebar' } },
    {
      name: 'customerLink',
      label: 'Customer link',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, position: 'sidebar', description: 'Send this link to the customer (after saving).' },
      hooks: { afterRead: [({ data }) => (data?.number && data?.token ? orderLink(data.number, data.token) : '')] },
    },
    { name: 'paidAt', label: 'Paid on', type: 'date', admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'internalNotes', label: 'Team notes (private)', type: 'textarea', admin: { position: 'sidebar' } },
    { name: 'token', type: 'text', admin: { hidden: true } },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'admin',
      options: [
        { label: 'Website cart', value: 'website' },
        { label: 'Made in admin', value: 'admin' },
      ],
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      type: 'row',
      fields: [
        { name: 'currency', type: 'select', required: true, defaultValue: 'EUR', options: [...CURRENCIES] },
        { name: 'total', type: 'number', admin: { readOnly: true, description: 'Worked out from the items.' } },
      ],
    },
    {
      name: 'items',
      type: 'array',
      minRows: 1,
      labels: { singular: 'Item', plural: 'Items' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'kind',
              type: 'select',
              defaultValue: 'other',
              options: [
                { label: 'Product', value: 'product' },
                { label: 'China tour seat', value: 'tour' },
                { label: 'Robot rental', value: 'rental' },
                { label: 'Service / training', value: 'service' },
                { label: 'Other', value: 'other' },
              ],
            },
            { name: 'name', type: 'text', required: true, admin: { description: 'e.g. "Pachu humanoid · 1 day hire, Berlin"' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'qty', label: 'Quantity', type: 'number', defaultValue: 1, min: 1, required: true },
            { name: 'unitPrice', label: 'Price each', type: 'number', min: 0, required: true },
            { name: 'ref', label: 'Product id', type: 'text', admin: { description: 'Filled in by the website cart.' } },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Customer',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', maxLength: 120 },
            { name: 'email', type: 'email' },
            { name: 'phone', label: 'Phone / WhatsApp', type: 'text', maxLength: 40 },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'company', type: 'text', maxLength: 160 },
            { name: 'vatId', label: 'VAT number', type: 'text', maxLength: 40 },
            { name: 'country', type: 'text', maxLength: 80 },
          ],
        },
        { name: 'address', label: 'Delivery / billing address', type: 'textarea', maxLength: 600 },
        { name: 'notes', label: 'Customer notes', type: 'textarea', maxLength: 2000 },
      ],
    },
    {
      type: 'collapsible',
      label: 'Payment',
      admin: { initCollapsed: true },
      fields: [
        { name: 'paymentProvider', label: 'Paid through', type: 'text', admin: { description: 'e.g. PayPal, bank transfer.' } },
        { name: 'paymentRef', label: 'Payment reference', type: 'text' },
      ],
    },
  ],
}
