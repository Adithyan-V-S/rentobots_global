/**
 * Contact details shown in the contact box (WhatsApp, WeChat, email, phone).
 * Set them in the hosting environment (Vercel → Settings → Environment Variables).
 * TODO before launch: real WhatsApp number, WeChat ID, QR code image and email.
 */
export const CONTACT = {
  /** International format, e.g. '+86 138 0000 0000'. */
  whatsapp: process.env.CONTACT_WHATSAPP || process.env.CONTACT_PHONE || '+91 70122 30818',
  wechat: process.env.CONTACT_WECHAT || '[WeChat ID]',
  /** e.g. '/assets/img/wechat-qr.png' (leave empty to hide the QR code) */
  wechatQr: process.env.CONTACT_WECHAT_QR || '',
  email: process.env.CONTACT_EMAIL || '[email address]',
  phone: process.env.CONTACT_PHONE || '+91 70122 30818',
}
