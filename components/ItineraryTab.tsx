'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── TYPES ──
export type Item = {
  id: string; section: string; title: string; sub: string | null
  item_date: string | null; start_time: string | null; end_time: string | null
  location: string | null; confirmation: string | null
}
export const ITEM_FIELDS = 'id, section, title, sub, item_date, start_time, end_time, location, confirmation'

type Props = { tripId: string; items: Item[]; onChange: () => Promise<void> }

// ── SCREEN ──
export default function ItineraryTab({ tripId, items, onChange }: Props) {
  const [editing, setEditing] = useState<Item | 'new' | null>(null)

  const close = () => setEditing(null)
  const form = (item?: Item) => (
    <ItemForm key={item?.id ?? 'new'} tripId={tripId} item={item} onCancel={close}
      onSaved={async () => { await onChange(); close() }} />
  )

  return (
    <>
      {editing === 'new'
        ? form()
        : <button style={{...btnStyle,marginBottom:16}} onClick={() => setEditing('new')}>Add to itinerary</button>}
      {!items.length && editing !== 'new' && <div style={{...cardStyle,color:'#666'}}>Nothing planned yet.</div>}
      {groupByDay(items).map(({ date, items: dayItems }) => (
        <section key={date ?? 'none'}>
          <h2 style={{fontSize:16,margin:'20px 0 10px'}}>{date ? formatDay(date) : 'Date not set'}</h2>
          {dayItems.map(item => editing !== 'new' && editing?.id === item.id
            ? form(item)
            : <ItemCard key={item.id} item={item} onEdit={() => setEditing(item)} />)}
        </section>
      ))}
    </>
  )
}

// ── COMPONENTS ──
function ItemCard({ item, onEdit }: { item: Item; onEdit: () => void }) {
  const time = item.start_time && [item.start_time, item.end_time].filter(Boolean).map(t => formatTime(t!)).join(' – ')
  return (
    <div style={{...cardStyle,display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:16}}>
      <div>
        {time && <div style={{color:'#14785c',fontSize:13,fontWeight:600,marginBottom:4}}>{time}</div>}
        <strong>{item.title}</strong>
        {item.location && <p style={mutedStyle}>{item.location}</p>}
        {item.sub && <p style={{...mutedStyle,whiteSpace:'pre-line'}}>{item.sub}</p>}
        {item.confirmation && <p style={mutedStyle}>Confirmation: {item.confirmation}</p>}
      </div>
      <button style={{...linkBtnStyle,padding:'0 0 8px 8px'}} aria-label={`Edit ${item.title}`} onClick={onEdit}>Edit</button>
    </div>
  )
}

function ItemForm({ tripId, item, onCancel, onSaved }: {
  tripId: string; item?: Item; onCancel: () => void; onSaved: () => Promise<void>
}) {
  const [title, setTitle]               = useState(item?.title ?? '')
  const [date, setDate]                 = useState(item?.item_date ?? '')
  const [start, setStart]               = useState(item?.start_time?.slice(0, 5) ?? '')
  const [end, setEnd]                   = useState(item?.end_time?.slice(0, 5) ?? '')
  const [location, setLocation]         = useState(item?.location ?? '')
  const [confirmation, setConfirmation] = useState(item?.confirmation ?? '')
  const [notes, setNotes]               = useState(item?.sub ?? '')
  const [error, setError]               = useState('')
  const [saving, setSaving]             = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Add a title.'); return }
    if (end && !start) { setError('Add a start time, or clear the end time.'); return }
    setSaving(true); setError('')
    const fields = {
      title: title.trim(),
      item_date: date || null,
      start_time: start || null,
      end_time: end || null,
      location: location.trim() || null,
      confirmation: confirmation.trim() || null,
      sub: notes.trim() || null,
    }
    const { data, error } = item
      ? await supabase.from('itinerary_items').update(fields).eq('id', item.id).select('id')
      : await supabase.from('itinerary_items').insert({ ...fields, trip_id: tripId, section: 'day' }).select('id')
    if (error || !data.length) {
      console.error('Save itinerary error:', error)
      setError(error ? 'This couldn\'t be saved. Please try again.' : 'Someone else deleted this item.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  const handleDelete = async () => {
    if (!item || !window.confirm(`Delete "${item.title}" for everyone?`)) return
    setSaving(true); setError('')
    const { error } = await supabase.from('itinerary_items').delete().eq('id', item.id)
    if (error) {
      console.error('Delete itinerary error:', error)
      setError('This couldn\'t be deleted. Please try again.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  return (
    <form style={cardStyle} onSubmit={handleSave}>
      <label style={labelStyle}>Title
        <input style={inputStyle} value={title} maxLength={120} autoFocus onChange={e => setTitle(e.target.value)} />
      </label>
      <label style={labelStyle}>Date
        <input style={inputStyle} type="date" value={date} onChange={e => setDate(e.target.value)} />
      </label>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        <label style={labelStyle}>Start time
          <input style={inputStyle} type="time" value={start} onChange={e => setStart(e.target.value)} />
        </label>
        <label style={labelStyle}>End time
          <input style={inputStyle} type="time" value={end} onChange={e => setEnd(e.target.value)} />
        </label>
      </div>
      <label style={labelStyle}>Location
        <input style={inputStyle} value={location} maxLength={200} onChange={e => setLocation(e.target.value)} />
      </label>
      <label style={labelStyle}>Confirmation number
        <input style={inputStyle} value={confirmation} maxLength={60} onChange={e => setConfirmation(e.target.value)} />
      </label>
      <label style={labelStyle}>Notes
        <textarea style={{...inputStyle,resize:'vertical'}} rows={3} value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} />
      </label>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={saving}>Cancel</button>
        {item && <button type="button" style={{...linkBtnStyle,color:'#c83232',marginLeft:'auto'}} onClick={handleDelete} disabled={saving}>Delete</button>}
      </div>
    </form>
  )
}

// ── HELPERS ──
// Items arrive sorted from the database, with undated ones last.
function groupByDay(items: Item[]) {
  const days: { date: string | null; items: Item[] }[] = []
  for (const item of items) {
    const last = days[days.length - 1]
    if (last && last.date === item.item_date) last.items.push(item)
    else days.push({ date: item.item_date, items: [item] })
  }
  return days
}

// Built from the parts so the day never shifts with the viewer's time zone.
function formatDay(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
