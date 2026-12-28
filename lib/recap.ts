import type { Item } from '@/components/ItineraryTab'
import { daysBetween, formatRange, toDay, type TripDates } from '@/lib/dates'
import { formatCents, toCents, type Expense } from '@/lib/money'

// ── TRIP RECAP ──
type Trip = TripDates & { name: string; destination: string; dates: string | null; currency?: string }
const MOST_PLANS = 10

// There's something to look back on once the trip has started. Trips without dates can be recapped any time.
export const canRecap = (trip: TripDates, items: Item[], expenses: Expense[], now: Date) =>
  (!trip.start_date || trip.start_date <= toDay(now)) && items.length + expenses.length > 0

// A message to send to anyone. It leaves out who paid, who owes whom, confirmation codes and notes.
export function recapText(trip: Trip, items: Item[], expenses: Expense[], names: string[], now: Date) {
  const today = toDay(now)
  const { start_date: start, end_date: end } = trip
  const days = start && end ? daysBetween(start, end) + 1 : 0
  const dates = start && end ? `${formatRange(start, end)} (${days} ${days === 1 ? 'day' : 'days'})` : trip.dates !== 'Dates TBD' && trip.dates

  // Plans so far, each title once. Travel days aren't highlights.
  const plans = Array.from(new Set(items
    .filter(i => i.section === 'day' && (!i.item_date || i.item_date <= today)).map(i => i.title.trim())))
  const total = expenses.reduce((sum, e) => sum + toCents(e.amount), 0)
  const biggest = expenses.reduce<Expense | null>((top, e) => top && toCents(top.amount) >= toCents(e.amount) ? top : e, null)
  const money = (cents: number) => formatCents(cents, trip.currency)

  return [
    [`${trip.name}: trip recap`, [trip.destination, dates].filter(Boolean).join(' · '), names.length > 1 && `With ${listNames(names)}`],
    plans.length > 0 && ['Highlights:', ...plans.slice(0, MOST_PLANS).map(p => `• ${p}`), plans.length > MOST_PLANS && `• and ${plans.length - MOST_PLANS} more`],
    total > 0 && [
      `Total spent: ${money(total)}${names.length > 1 ? `, about ${money(Math.round(total / names.length))} each on average` : ''}`,
      expenses.length > 1 && `Biggest cost: ${biggest!.name}, ${money(toCents(biggest!.amount))}`,
    ],
  ].filter((part): part is (string | false)[] => !!part).map(part => part.filter(Boolean).join('\n')).join('\n\n')
}

// ── HELPERS ──
const listNames = (names: string[]) => `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
