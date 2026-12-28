'use client'
import { useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import DateFields from '@/components/DateFields'
import ReminderSettings from '@/components/ReminderSettings'
import type { Item, ItemPerson } from '@/components/ItineraryTab'
import { checkDates, formatRange, formatTimes, planFor, tripProgress, type TripDates } from '@/lib/dates'
import { btnStyle, cardStyle, errorStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

type Props = {
  trip: TripDates & { id: string }; isOrganizer: boolean; userId: string; now: Date
  items: Item[]; itemPeople: ItemPerson[]; onChange: () => Promise<void>; recap: ReactNode
}

// ── SCREEN ──
export default function TodayTab({ trip, isOrganizer, userId, now, items, itemPeople, onChange, recap }: Props) {
  const [editing, setEditing] = useState(false)
  const progress = tripProgress(trip, now)

  // Nobody chosen for an item means everyone is joining.
  const mine = (item: Item) => {
    const chosen = itemPeople.filter(p => p.item_id === item.id)
    return !chosen.length || chosen.some(p => p.user_id === userId)
  }
  const plan = planFor(items, mine, now)

  return (
    <>
      {editing
        ? <DatesForm trip={trip} onCancel={() => setEditing(false)} onSaved={async () => { await onChange(); setEditing(false) }} />
        : (
          <div style={{...cardStyle,display:'flex',justifyContent:'space-between',alignItems:'center',gap:16}}>
            {progress
              ? <strong style={{fontSize:20}}>{progress}</strong>
              : <span style={{color:'#666'}}>{isOrganizer ? 'Add the trip dates to see a countdown.' : 'The organizer hasn\'t added the trip dates yet.'}</span>}
            {isOrganizer && <button style={{...linkBtnStyle,flexShrink:0}} onClick={() => setEditing(true)}>{progress ? 'Change dates' : 'Add dates'}</button>}
          </div>
        )}

      {plan.now.map(item => <PlanCard key={item.id} label="Now" item={item} />)}
      {plan.next && <PlanCard label={`Up next, ${plan.nextDay}`} item={plan.next} />}
      {plan.rest.length > 0 && (
        <>
          <h2 style={{fontSize:16,margin:'20px 0 10px'}}>Also today</h2>
          {plan.rest.map(item => (
            <PlanCard key={item.id} item={item} label={!mine(item) ? 'You\'re not joining' : plan.isOver(item) ? 'Earlier' : undefined}
              faded={!mine(item) || plan.isOver(item)} />
          ))}
        </>
      )}
      {!plan.now.length && !plan.next && !plan.rest.length && <div style={{...cardStyle,color:'#666'}}>Nothing coming up. Add plans with a date under Itinerary.</div>}
      {recap}
      <ReminderSettings tripId={trip.id} userId={userId} />
    </>
  )
}

// ── COMPONENTS ──
function PlanCard({ item, label, faded }: { item: Item; label?: string; faded?: boolean }) {
  const times = formatTimes(item)
  return (
    <div style={{...cardStyle,background:faded ? '#f7fbfa' : '#fff'}}>
      {label && <div style={{color:faded ? '#666' : '#14785c',fontSize:13,fontWeight:600,marginBottom:4}}>{label}</div>}
      <strong style={{fontSize:17}}>{item.title}</strong>
      {times && <p style={mutedStyle}>{times}</p>}
      {item.location && (
        <p style={mutedStyle}>{item.location} · <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
          target="_blank" rel="noreferrer" style={{color:'#14785c',fontWeight:600}}>Map</a></p>
      )}
      {item.sub && <p style={{...mutedStyle,whiteSpace:'pre-line'}}>{item.sub}</p>}
      {item.confirmation && <p style={mutedStyle}>Confirmation: {item.confirmation}</p>}
    </div>
  )
}

function DatesForm({ trip, onCancel, onSaved }: { trip: Props['trip']; onCancel: () => void; onSaved: () => Promise<void> }) {
  const [start, setStart]   = useState(trip.start_date ?? '')
  const [end, setEnd]       = useState(trip.end_date ?? '')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = checkDates(start, end)
    if (problem) { setError(problem); return }
    setSaving(true); setError('')
    const { data, error } = await supabase.from('trips')
      .update({ start_date: start || null, end_date: end || null, dates: start ? formatRange(start, end) : 'Dates TBD' })
      .eq('id', trip.id).select('id')
    if (error || !data.length) {
      console.error('Save dates error:', error)
      setError('The dates couldn\'t be saved. Please try again.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  return (
    <form style={cardStyle} onSubmit={handleSave} noValidate>
      <DateFields start={start} end={end} onStart={setStart} onEnd={setEnd} />
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  )
}
