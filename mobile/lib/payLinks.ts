import { centsToText } from '@/lib/money'

// ── PAYMENT LINKS ──
// These only open the other app with the amount filled in. GoTogether never touches the money.
export type PayNames = { venmo: string | null; cashapp: string | null; paypal: string | null }

type PayService = {
  currencies: string[]; key: keyof PayNames; label: string; prefix: string; pattern: RegExp
  link: (name: string, cents: number, currency: string) => string
}

export const PAY_SERVICES: PayService[] = [
  {
    currencies: ['USD'],
    key: 'venmo', label: 'Venmo', prefix: '@', pattern: /^[A-Za-z0-9_-]{1,30}$/,
    link: (name: string, cents: number) =>
      `https://venmo.com/?txn=pay&audience=private&recipients=${name}&amount=${centsToText(cents)}&note=GoTogether`,
  },
  {
    currencies: ['USD'],
    key: 'cashapp', label: 'Cash App', prefix: '$', pattern: /^[A-Za-z0-9_-]{1,20}$/,
    link: (name: string, cents: number) => `https://cash.app/$${name}/${centsToText(cents)}`,
  },
  {
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'MXN', 'AUD', 'BRL', 'CHF', 'CZK', 'DKK', 'HKD', 'ILS', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'SEK', 'SGD', 'THB'],
    key: 'paypal', label: 'PayPal', prefix: 'paypal.me/', pattern: /^[A-Za-z0-9]{1,20}$/,
    link: (name: string, cents: number, currency: string) => `https://paypal.me/${name}/${centsToText(cents)}${currency}`,
  },
]

// Accepts "@sam", "$sam" or a pasted link, and keeps just the username.
export function cleanPayName(text: string) {
  return text.trim().replace(/[/?]+$/, '').replace(/^.*\//, '').replace(/^[@$]/, '')
}
