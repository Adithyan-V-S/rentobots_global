/**
 * Contact details shown in the contact box (it replaces WhatsApp on the global site).
 * TODO before launch: real WeChat ID, QR code image and an overseas email / phone.
 */
export const CONTACT = {
  wechat: process.env.CONTACT_WECHAT || '[WeChat ID]',
  /** e.g. '/assets/img/wechat-qr.png' (leave empty to hide the QR code) */
  wechatQr: process.env.CONTACT_WECHAT_QR || '',
  email: process.env.CONTACT_EMAIL || '[email address]',
  phone: process.env.CONTACT_PHONE || '+91 70122 30818',
}
