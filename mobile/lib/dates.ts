import type { Item } from '@/lib/types'

// ── DATES ──
// Trip dates are plain days such as "2027-06-12", with no time zone, so they never shift for anyone.
// "Now" comes from the phone, which follows the local time wherever you are.
const two = (n: number) => String(n).padStart(2, '0')
export const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`

// Built from the parts so the day never shifts with the viewer's time zone.
function fromDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Counted in UTC, so clock changes don't add or lose a day.
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
}

// True when the month or year changed but the day of the month didn't. The 31st becomes the last day of a shorter month.
export function onlyMonthChanged(from: string, to: string) {
  const [y, m, d] = to.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  return from.slice(0, 7) !== to.slice(0, 7) && d === Math.min(Number(from.slice(8)), lastDay)
}

export function formatDay(day: string) {
  return fromDay(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${two(m)} ${h < 12 ? 'AM' : 'PM'}`
}

export const formatTimes = (item: Item) =>
  item.start_time && [item.start_time, item.end_time].filter(Boolean).map(t => formatTime(t!)).join(' – ')

// "Jun 12–18, 2027", "Jun 28 – Jul 3, 2027" or "Dec 30, 2027 – Jan 2, 2028"
export function formatRange(start: string, end: string) {
  const [a, b] = [fromDay(start), fromDay(end)]
  const short = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  if (start === end) return `${short(a)}, ${a.getFullYear()}`
  if (a.getFullYear() !== b.getFullYear()) return `${short(a)}, ${a.getFullYear()} – ${short(b)}, ${b.getFullYear()}`
  if (a.getMonth() !== b.getMonth()) return `${short(a)} – ${short(b)}, ${b.getFullYear()}`
  return `${short(a)}–${b.getDate()}, ${b.getFullYear()}`
}

// Returns what's wrong with the dates someone picked, or null.
export function checkDates(start: string, end: string) {
  if (!start !== !end) return 'Choose both a start date and an end date.'
  if (start && end < start) return 'The end date must be after the start date.'
  if (start && daysBetween(start, end) > 366) return 'A trip can be up to a year long. Check the dates.'
  return null
}

// ── TRIP PROGRESS ──
export type TripDates = { start_date?: string | null; end_date?: string | null }

// "12 days to go", "Day 2 of 5" or "This trip has ended". Null when the trip has no dates.
export function tripProgress({ start_date, end_date }: TripDates, now: Date) {
  if (!start_date || !end_date) return null
  const today = toDay(now)
  const toGo = daysBetween(today, start_date)
  if (toGo > 1) return `${toGo} days to go`
  if (toGo === 1) return 'Starts tomorrow'
  if (today > end_date) return 'This trip has ended'
  return `Day ${1 - toGo} of ${daysBetween(start_date, end_date) + 1}`
}

// True from the day before the trip until its last day.
export function isTripTime({ start_date, end_date }: TripDates, now: Date) {
  return !!start_date && !!end_date && daysBetween(toDay(now), start_date) <= 1 && toDay(now) <= end_date
}

// ── WHAT'S NEXT ──
// `mine` says whether you're joining an item, so "next" is always something you're part of.
export function planFor<T extends Item>(items: T[], mine: (item: Item) => boolean, date: Date) {
  const today = toDay(date)
  const yesterday = toDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1))
  const time = `${two(date.getHours())}:${two(date.getMinutes())}:00`

  const isNow = ({ item_date, start_time: start, end_date, end_time: end }: Item) => {
    if (!start || !end) return false
    if (end_date) return `${item_date} ${start}` <= `${today} ${time}` && `${today} ${time}` < `${end_date} ${end}`
    const overnight = end <= start // such as 9 PM to 1 AM
    if (item_date === yesterday) return overnight && time < end
    return item_date === today && start <= time && (overnight || time < end)
  }
  const now = items.filter(i => mine(i) && isNow(i))
  // Items arrive in date and time order, so the first match is the soonest.
  const next = items.find(i => mine(i) && i.item_date
    && (i.item_date > today || (i.item_date === today && !!i.start_time && i.start_time > time))) ?? null
  const rest = items.filter(i => i.item_date === today && i !== next && !now.includes(i))
  const isOver = (i: Item) => !!i.start_time && !isNow(i) && i.start_time <= time
  const nextDay = !next?.item_date || next.item_date === today ? 'today'
    : daysBetween(today, next.item_date) === 1 ? 'tomorrow' : formatDay(next.item_date)
  return { now, next, nextDay, rest, isOver }
}
