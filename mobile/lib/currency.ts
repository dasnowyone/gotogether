// ── CURRENCIES ──
// `trip` marks the ones a trip can be kept in (all use cents). Any of them can be used for a single expense.
// The database has the same trip list, in supabase/09_currencies.sql.
export const CURRENCIES = [
  { code: 'USD', name: 'US dollar', trip: true },
  { code: 'EUR', name: 'Euro', trip: true },
  { code: 'GBP', name: 'British pound', trip: true },
  { code: 'CAD', name: 'Canadian dollar', trip: true },
  { code: 'MXN', name: 'Mexican peso', trip: true },
  { code: 'AUD', name: 'Australian dollar', trip: true },
  { code: 'BRL', name: 'Brazilian real', trip: true },
  { code: 'CHF', name: 'Swiss franc', trip: true },
  { code: 'CNY', name: 'Chinese yuan', trip: true },
  { code: 'CZK', name: 'Czech koruna', trip: true },
  { code: 'DKK', name: 'Danish krone', trip: true },
  { code: 'HKD', name: 'Hong Kong dollar', trip: true },
  { code: 'HUF', name: 'Hungarian forint', trip: false },
  { code: 'IDR', name: 'Indonesian rupiah', trip: false },
  { code: 'ILS', name: 'Israeli shekel', trip: true },
  { code: 'INR', name: 'Indian rupee', trip: true },
  { code: 'ISK', name: 'Icelandic króna', trip: false },
  { code: 'JPY', name: 'Japanese yen', trip: false },
  { code: 'KRW', name: 'South Korean won', trip: false },
  { code: 'MYR', name: 'Malaysian ringgit', trip: true },
  { code: 'NOK', name: 'Norwegian krone', trip: true },
  { code: 'NZD', name: 'New Zealand dollar', trip: true },
  { code: 'PHP', name: 'Philippine peso', trip: true },
  { code: 'PLN', name: 'Polish zloty', trip: true },
  { code: 'SEK', name: 'Swedish krona', trip: true },
  { code: 'SGD', name: 'Singapore dollar', trip: true },
  { code: 'THB', name: 'Thai baht', trip: true },
  { code: 'TWD', name: 'New Taiwan dollar', trip: false },
  { code: 'VND', name: 'Vietnamese dong', trip: false },
  { code: 'ZAR', name: 'South African rand', trip: true },
]
export const TRIP_CURRENCIES = CURRENCIES.filter(c => c.trip)
export const DEFAULT_CURRENCY = 'USD'

// ── RATES ──
// The latest daily rate, as text so no digits are lost. Only the two currency codes are sent.
export async function fetchRate(from: string, to: string): Promise<string | null> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 8000)
  try {
    const res = await fetch(`https://api.frankfurter.dev/v2/rate/${from}/${to}`, { signal: stop.signal })
    const rate = res.ok ? String((await res.json()).rate) : ''
    return isRate(rate) ? rate : null
  } catch (err) {
    console.error('Exchange rate error:', err)
    return null
  } finally {
    clearTimeout(timer)
  }
}

export const isRate = (text: string) => /^(\d{1,6}(\.\d{0,12})?|\.\d{1,12})$/.test(text) && Number(text) > 0

// Converts whole cents with whole-number math, rounding half a cent up.
export function convertCents(cents: number, rate: string) {
  const [whole, decimals = ''] = rate.split('.')
  const scale = BigInt('1' + '0'.repeat(decimals.length))
  return Number((BigInt(cents) * BigInt(whole + decimals) * BigInt(2) + scale) / (scale * BigInt(2)))
}
