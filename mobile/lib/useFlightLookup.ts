import { useEffect, useRef, useState } from 'react'
import { confirm } from '@/lib/confirm'
import { supabase } from '@/lib/supabase'

// ── WHAT A LOOKUP GIVES BACK ──
type Moment = { date: string; time: string }
export type FoundFlight = { airline: string; from: string; to: string; departs: Moment; arrives: Moment; canceled: boolean }
type Answer = { flights?: FoundFlight[]; problem?: 'none' | 'far' | 'busy' | 'down' | 'off' }

// The boxes a lookup can fill: what's in each one now and how to change it.
export type Boxes = Record<'airline' | 'from' | 'to' | 'startTime' | 'endDate' | 'endTime', { label: string; value: string; set: (value: string) => void }>
type Name = keyof Boxes

const PROBLEMS = {
  none: 'No flight with that number was found that day. Check both, or fill in the details yourself.',
  far: 'That flight\'s schedule isn\'t out yet. Fill in the details yourself for now.',
  busy: 'Flight lookup has reached its limit for now. Fill in the details yourself.',
  down: 'Flight details couldn\'t be looked up. Fill them in yourself, or try again later.',
}

// ── FLIGHT LOOKUP ──
// Fills in a flight once there's a flight number and a departure date. Says nothing if the server's lookup isn't switched on.
export function useFlightLookup({ number, date, paused, boxes }: { number: string; date: string; paused: boolean; boxes: Boxes }) {
  const wanted = `${number.toUpperCase().replace(/[\s-]/g, '')} ${date}`
  const [looked, setLooked]   = useState(wanted) // a saved flight isn't looked up again until its number or date changes
  const [looking, setLooking] = useState(false)
  const [message, setMessage] = useState('')
  const [choices, setChoices] = useState<FoundFlight[]>([])
  const [filled, setFilled]   = useState(false)
  const latest = useRef(boxes); latest.current = boxes
  const ours = useRef<Partial<Record<Name, string>>>({}) // what a lookup put in each box

  // Puts a flight in the form, or takes out the last one when there's none. What someone typed is never replaced without asking.
  const fill = (flight?: FoundFlight) => {
    const values: Record<Name, string> = {
      airline: flight?.airline ?? '', from: flight?.from ?? '', to: flight?.to ?? '',
      startTime: flight?.departs.time ?? '', endDate: flight?.arrives.date ?? '', endTime: flight?.arrives.time ?? '',
    }
    const names = Object.keys(values) as Name[]
    const put = (name: Name) => { latest.current[name].set(values[name]); ours.current[name] = values[name] }
    const free = names.filter(n => !latest.current[n].value || latest.current[n].value === ours.current[n])
    const typed = names.filter(n => !free.includes(n) && values[n] && values[n] !== latest.current[n].value)
    free.forEach(put)
    setFilled(!!flight); setChoices([]); setMessage(flight?.canceled ? 'The airline lists this flight as canceled.' : '')
    if (typed.length) confirm('Replace what\'s there?', `The flight details found are different for: ${typed.map(n => latest.current[n].label.toLowerCase()).join(', ')}.`, 'Replace', () => typed.forEach(put))
  }

  useEffect(() => {
    if (paused || wanted === looked || !/^([A-Z]{2,3}|[A-Z]\d|\d[A-Z])\d{1,4}[A-Z]? \d/.test(wanted)) return
    let active = true
    // Waits for a pause in typing, as each lookup uses up some of the monthly limit.
    const timer = setTimeout(async () => {
      setLooking(true); setMessage(''); setChoices([])
      const [flightNumber, day] = wanted.split(' ')
      const { data, error } = await supabase.functions.invoke<Answer>('flight-lookup', { body: { number: flightNumber, date: day } })
      if (!active) return
      setLooking(false); setLooked(wanted)
      const off = data?.problem === 'off' || error?.context?.status === 404
      if (off) return
      if (error) console.error('Flight lookup error:', error)
      const flights = data?.flights ?? []
      fill(flights.length === 1 ? flights[0] : undefined)
      if (flights.length > 1) setChoices(flights)
      if (!flights.length) setMessage(PROBLEMS[(data?.problem as keyof typeof PROBLEMS) ?? 'down'])
    }, 1000)
    return () => { active = false; clearTimeout(timer); setLooking(false) }
  }, [wanted, looked, paused])

  return { looking, message, choices, filled, choose: fill }
}
