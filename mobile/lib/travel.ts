import { formatDay, formatTime, formatTimes } from '@/lib/dates'
import type { Item, TravelKind } from '@/lib/types'

// ── WORDS FOR EACH KIND ──
export const TRAVEL = {
  flight: { heading: 'Flights', add: 'Add flight', edit: 'Edit flight', empty: 'No flights yet.', start: 'Departure', end: 'Arrival', people: 'Who\'s on this flight' },
  stay: { heading: 'Places to stay', add: 'Add stay', edit: 'Edit stay', empty: 'No hotels or rentals yet.', start: 'Check-in', end: 'Check-out', people: 'Who\'s staying here' },
  car: { heading: 'Rental cars', add: 'Add car', edit: 'Edit car', empty: 'No rental cars yet.', start: 'Pick-up', end: 'Drop-off', people: 'Who\'s sharing this car' },
}
export const KINDS = Object.keys(TRAVEL) as TravelKind[]

// The name used wherever a plan is listed, such as updates and expenses.
export function travelTitle(kind: TravelKind, name: string, flightNumber: string, to: string) {
  if (kind === 'stay') return name
  if (kind === 'car') return `${name} rental car`
  return [name || 'Flight', flightNumber, to && `to ${to}`].filter(Boolean).join(' ')
}

// ── DAY BY DAY ──
// A stay or car is on the itinerary twice: when it starts and when it ends.
export type Entry = Item & { ending?: boolean }
export const entryKey = (entry: Entry) => entry.id + (entry.ending ? '-end' : '')

export function dayByDay(items: Item[]): Entry[] {
  const entries = items.flatMap((item): Entry[] => {
    if (item.kind !== 'stay' && item.kind !== 'car') return [item]
    const [first, last] = item.kind === 'stay' ? ['Check in', 'Check out'] : ['Pick up', 'Drop off']
    const start = { ...item, title: `${first}: ${item.title}`, end_date: null, end_time: null }
    if (!item.end_date) return [start]
    return [start, {
      ...item, ending: true, title: `${last}: ${item.title}`, item_date: item.end_date, start_time: item.end_time, end_date: null, end_time: null,
      location: item.end_location || item.location, sub: null,
    }]
  })
  // Undated ones go last, and ones without a time go first in their day. Ties keep the database's order.
  const order = (e: Entry) => `${e.item_date ?? '9999-12-31'} ${e.start_time ?? ''}`
  return entries.sort((a, b) => order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0)
}

// ── TIMES AND PLACES ──
// "8:05 AM – 11:20 AM", with the day added when a flight lands on another one.
export function entryTimes(entry: Entry) {
  const times = formatTimes(entry)
  return entry.end_date && entry.end_date !== entry.item_date ? `${times || 'Time not set'}, arrives ${formatDay(entry.end_date)}` : times
}
export const entryPlace = (entry: Entry) =>
  entry.kind === 'flight' ? [entry.location, entry.end_location].filter(Boolean).join(' → ') : entry.location

// "Saturday, June 12 at 3:00 PM"
export const formatWhen = (day: string | null, time: string | null) =>
  [day && formatDay(day), time && formatTime(time)].filter(Boolean).join(' at ')

// Returns what's wrong with the dates someone picked, or null.
export function checkTravelDates(kind: TravelKind, start: string, end: string) {
  const words = TRAVEL[kind]
  if (end && !start) return `Add the ${words.start.toLowerCase()} date, or clear the ${words.end.toLowerCase()} date.`
  // A flight over the date line can land the day before it leaves.
  const allowed = kind === 'flight' ? 86400000 : 0
  if (end && Date.parse(end) < Date.parse(start) - allowed) return `The ${words.end.toLowerCase()} date must be after the ${words.start.toLowerCase()} date.`
  return null
}
