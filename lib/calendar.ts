import type { Item } from '@/components/ItineraryTab'

// ── TIMES ──
export function isTimeZone(zone: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true } catch { return false }
}

// The exact moment for a day and time in a time zone, such as 7 PM in Cairns.
export function momentIn(zone: string, day: string, time: string) {
  const wanted = Date.parse(`${day}T${time.slice(0, 5)}:00Z`)
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  })
  const clockAt = (moment: number) => {
    const part = Object.fromEntries(format.formatToParts(moment).map(p => [p.type, Number(p.value)]))
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute)
  }
  // The second pass settles times close to a clock change.
  let moment = wanted - (clockAt(wanted) - wanted)
  moment += wanted - clockAt(moment)
  return new Date(moment)
}

const nextDay = (day: string) => new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10)
const stamp = (moment: Date) => moment.toISOString().replace(/[-:]|\.\d+/g, '') // 20270613T090000Z

// Start and end as calendars write them. No start time means all day. No end time means one hour.
function when(item: Item, zone: string) {
  const day = item.item_date!
  if (!item.start_time) return { allDay: true, start: day.replace(/-/g, ''), end: nextDay(day).replace(/-/g, '') }
  const start = momentIn(zone, day, item.start_time)
  const end = item.end_time
    ? momentIn(zone, item.end_time <= item.start_time ? nextDay(day) : day, item.end_time) // past midnight
    : new Date(start.getTime() + 3600000)
  return { allDay: false, start: stamp(start), end: stamp(end) }
}

const details = (item: Item) =>
  [item.sub, item.confirmation && `Confirmation: ${item.confirmation}`].filter(Boolean).join('\n')

// ── GOOGLE CALENDAR ──
// Opens Google Calendar with one item filled in, ready to save.
export function googleLink(item: Item, zone: string) {
  const { start, end } = when(item, zone)
  const query = new URLSearchParams({ action: 'TEMPLATE', text: item.title, dates: `${start}/${end}` })
  if (item.location) query.set('location', item.location)
  if (details(item)) query.set('details', details(item))
  return `https://calendar.google.com/calendar/render?${query}`
}

// ── CALENDAR FILE ──
// The standard calendar format (RFC 5545), which Apple Calendar, Outlook and Google can all read.
export function calendarFile(tripName: string, items: Item[], zone: string, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GoTogether//Trip//EN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escape(tripName)}`]
  for (const item of items.filter(i => i.item_date)) {
    const { allDay, start, end } = when(item, zone)
    const type = allDay ? ';VALUE=DATE' : ''
    lines.push(
      'BEGIN:VEVENT', `UID:${item.id}@gotogether`, `DTSTAMP:${stamp(now)}`, `SEQUENCE:${Math.floor(now.getTime() / 60000)}`,
      `DTSTART${type}:${start}`, `DTEND${type}:${end}`, `SUMMARY:${escape(item.title)}`,
      ...(item.location ? [`LOCATION:${escape(item.location)}`] : []),
      ...(details(item) ? [`DESCRIPTION:${escape(details(item))}`] : []),
      'END:VEVENT',
    )
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}

const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n')

// Lines can be at most 75 bytes. Longer ones continue on the next line after a space.
function fold(line: string) {
  let out = '', size = 0
  for (const char of Array.from(line)) {
    const bytes = new TextEncoder().encode(char).length
    if (size + bytes > 75) { out += '\r\n '; size = 1 }
    out += char
    size += bytes
  }
  return out
}
