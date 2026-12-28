import { centsToText } from '@/lib/money'

// ── PAYMENT LINKS ──
// These only open the other app with the amount filled in. GoTogether never touches the money.
export type PayNames = { venmo: string | null; cashapp: string | null; paypal: string | null }

export const PAY_SERVICES = [
  {
    key: 'venmo', label: 'Venmo', prefix: '@', pattern: /^[A-Za-z0-9_-]{1,30}$/,
    link: (name: string, cents: number) =>
      `https://venmo.com/?txn=pay&audience=private&recipients=${name}&amount=${centsToText(cents)}&note=GoTogether`,
  },
  {
    key: 'cashapp', label: 'Cash App', prefix: '$', pattern: /^[A-Za-z0-9_-]{1,20}$/,
    link: (name: string, cents: number) => `https://cash.app/$${name}/${centsToText(cents)}`,
  },
  {
    key: 'paypal', label: 'PayPal', prefix: 'paypal.me/', pattern: /^[A-Za-z0-9]{1,20}$/,
    link: (name: string, cents: number) => `https://paypal.me/${name}/${centsToText(cents)}USD`,
  },
] as const

// Accepts "@sam", "$sam" or a pasted link, and keeps just the username.
export function cleanPayName(text: string) {
  return text.trim().replace(/[/?]+$/, '').replace(/^.*\//, '').replace(/^[@$]/, '')
}
