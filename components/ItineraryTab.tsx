'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import AddToCalendar from '@/components/AddToCalendar'
import Ideas, { IdeaForm, type Idea } from '@/components/Ideas'
import type { ExpenseDraft } from '@/components/ExpensesTab'
import { formatDay, formatTimes } from '@/lib/dates'
import { formatCents, toCents, type Expense } from '@/lib/money'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── TYPES ──
export type Item = {
  id: string; section: string; title: string; sub: string | null
  item_date: string | null; start_time: string | null; end_time: string | null
  location: string | null; confirmation: string | null
}
export const ITEM_FIELDS = 'id, section, title, sub, item_date, start_time, end_time, location, confirmation'

export type ItemPerson = { item_id: string; user_id: string }
type Person = { id: string; name: string }
type Props = {
  tripId: string; userId: string; currency: string; items: Item[]; itemPeople: ItemPerson[]; people: Person[]; expenses: Expense[]
  ideas: Idea[] | null; isOrganizer: boolean
  onChange: () => Promise<void>; onAddCost: (draft: ExpenseDraft) => void
}

// ── SCREEN ──
export default function ItineraryTab({ tripId, userId, currency, items, itemPeople, people, expenses, ideas, isOrganizer, onChange, onAddCost }: Props) {
  const [editing, setEditing] = useState<Item | 'new' | 'idea' | null>(null)
  const [fromIdea, setFromIdea] = useState<Idea | null>(null) // the idea a new item is based on
  const [showCalendar, setShowCalendar] = useState(false)

  // Nobody chosen for an item means everyone is joining.
  const joining = (item?: Item) => {
    const chosen = people.filter(p => itemPeople.some(x => x.item_id === item?.id && x.user_id === p.id))
    return chosen.length ? chosen : people
  }
  const forCalendar = items.filter(i => i.item_date && joining(i).some(p => p.id === userId))
  const costsOf = (item: Item) => expenses.filter(e => e.itinerary_item_id === item.id)

  // Closes only the form it was called for, so one opened while another was saving stays open.
  const close = (form: typeof editing) => setEditing(now => now === form ? null : now)
  // The plan being edited stays put, so its form isn't lost if someone else moves or deletes it.
  const open = typeof editing === 'object' ? editing : null
  const shown = !open ? items : items.some(i => i.id === open.id) ? items.map(i => i.id === open.id ? open : i) : [...items, open]

  const form = (item?: Item) => (
    <ItemForm key={item?.id ?? fromIdea?.id ?? 'new'} tripId={tripId} item={item} idea={item ? null : fromIdea} onCancel={() => { close(item ?? 'new'); onChange() }}
      people={people} joining={joining(item).map(p => p.id)} hasCosts={!!item && costsOf(item).length > 0}
      onSaved={async id => {
        // A planned idea leaves the voting list.
        if (!item && fromIdea) {
          const { error } = await supabase.from('votes').update({ item_id: id }).eq('id', fromIdea.id)
          if (error) console.error('Link idea error:', error)
        }
        await onChange(); close(item ?? 'new')
      }} />
  )

  return (
    <>
      {editing === 'new'
        ? form()
        : editing === 'idea' ? <IdeaForm tripId={tripId} onCancel={() => close('idea')} onSaved={async () => { await onChange(); close('idea') }} />
        : (
          <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:'4px 20px',marginBottom:16}}>
            <button style={btnStyle} onClick={() => { setFromIdea(null); setEditing('new') }}>Add to itinerary</button>
            {ideas && <button style={linkBtnStyle} onClick={() => setEditing('idea')}>Suggest an idea</button>}
            {forCalendar.length > 0 && !showCalendar && <button style={linkBtnStyle} onClick={() => setShowCalendar(true)}>Add to calendar</button>}
          </div>
        )}
      {showCalendar && forCalendar.length > 0 && <AddToCalendar tripId={tripId} items={forCalendar} onClose={() => setShowCalendar(false)} />}
      {ideas && editing !== 'new' && (
        <Ideas userId={userId} isOrganizer={isOrganizer} ideas={ideas} people={people} onChange={onChange}
          onPlan={idea => { setFromIdea(idea); setEditing('new') }} />
      )}
      {!shown.length && editing !== 'new' && <div style={{...cardStyle,color:'#666'}}>Nothing planned yet.</div>}
      {groupByDay(shown).map(({ date, items: dayItems }) => (
        <section key={date ?? 'none'}>
          <h2 style={{fontSize:16,margin:'20px 0 10px'}}>{date ? formatDay(date) : 'Date not set'}</h2>
          {dayItems.map(item => open?.id === item.id
            ? form(item)
            : (
              <ItemCard key={item.id} item={item} currency={currency} onEdit={() => setEditing(item)}
                joining={joining(item).length < people.length ? joining(item) : null}
                cost={costsOf(item).reduce((sum, e) => sum + toCents(e.amount), 0)}
                onAddCost={() => onAddCost({ itemId: item.id, name: item.title, people: joining(item).map(p => p.id) })} />
            ))}
        </section>
      ))}
    </>
  )
}

// ── COMPONENTS ──
function ItemCard({ item, currency, joining, cost, onEdit, onAddCost }: {
  item: Item; currency: string; joining: Person[] | null; cost: number; onEdit: () => void; onAddCost: () => void
}) {
  const time = formatTimes(item)
  return (
    <div style={{...cardStyle,display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:16}}>
      <div>
        {time && <div style={{color:'#14785c',fontSize:13,fontWeight:600,marginBottom:4}}>{time}</div>}
        <strong>{item.title}</strong>
        {item.location && <p style={mutedStyle}>{item.location}</p>}
        {item.sub && <p style={{...mutedStyle,whiteSpace:'pre-line'}}>{item.sub}</p>}
        {item.confirmation && <p style={mutedStyle}>Confirmation: {item.confirmation}</p>}
        {joining && <p style={mutedStyle}>Joining: {joining.map(p => p.name).join(', ')}</p>}
        {cost > 0 && <p style={mutedStyle}>Cost: {formatCents(cost, currency)}</p>}
        <button style={{...linkBtnStyle,display:'block',padding:'6px 0 0'}} aria-label={`Add cost for ${item.title}`} onClick={onAddCost}>Add cost</button>
      </div>
      <button style={{...linkBtnStyle,padding:'0 0 8px 8px'}} aria-label={`Edit ${item.title}`} onClick={onEdit}>Edit</button>
    </div>
  )
}

function ItemForm({ tripId, item, idea, people, joining, hasCosts, onCancel, onSaved }: {
  tripId: string; item?: Item; idea: Idea | null; people: Person[]; joining: string[]; hasCosts: boolean
  onCancel: () => void; onSaved: (id: string) => Promise<void>
}) {
  const [title, setTitle]               = useState(item?.title ?? idea?.title ?? '')
  const [date, setDate]                 = useState(item?.item_date ?? '')
  const [start, setStart]               = useState(item?.start_time?.slice(0, 5) ?? '')
  const [end, setEnd]                   = useState(item?.end_time?.slice(0, 5) ?? '')
  const [location, setLocation]         = useState(item?.location ?? '')
  const [confirmation, setConfirmation] = useState(item?.confirmation ?? '')
  const [notes, setNotes]               = useState(item?.sub ?? idea?.meta ?? '')
  const [going, setGoing]               = useState(joining)
  const [savedId, setSavedId]           = useState(item?.id) // so a retry never adds the item twice
  const [error, setError]               = useState('')
  const [saving, setSaving]             = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Add a title.'); return }
    if (end && !start) { setError('Add a start time, or clear the end time.'); return }
    if (!going.length) { setError('Choose at least one person who\'s joining.'); return }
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
    const { data, error } = savedId
      ? await supabase.from('itinerary_items').update(fields).eq('id', savedId).select('id')
      : await supabase.from('itinerary_items').insert({ ...fields, trip_id: tripId, section: 'day' }).select('id')
    if (error || !data.length) {
      console.error('Save itinerary error:', error)
      setError(error ? 'This couldn\'t be saved. Please try again.' : 'Someone else deleted this item.')
      setSaving(false)
      return
    }
    const id: string = data[0].id
    setSavedId(id)
    if (going.length !== joining.length || going.some(p => !joining.includes(p))) {
      const { error: peopleError } = await supabase.rpc('set_item_people', {
        for_item: id, people: going.length === people.length ? [] : going,
      })
      if (peopleError) {
        console.error('Save who is joining error:', peopleError)
        setError('The item was saved, but who\'s joining wasn\'t. Please try again.')
        setSaving(false)
        return
      }
    }
    await onSaved(id)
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
    await onSaved(item.id)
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
      {people.length > 1 && (
        <fieldset style={{border:'none',padding:0,margin:'0 0 14px'}}>
          <legend style={{...labelStyle,padding:0,marginBottom:4}}>Who&apos;s joining</legend>
          {people.map(p => (
            <label key={p.id} style={{display:'flex',alignItems:'center',gap:10,fontSize:15,padding:'8px 0'}}>
              <input type="checkbox" checked={going.includes(p.id)}
                onChange={e => setGoing(ids => e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id))} />{p.name}
            </label>
          ))}
          {hasCosts && <p style={{...mutedStyle,fontSize:13}}>Costs you already added won&apos;t change. Edit them under Expenses.</p>}
        </fieldset>
      )}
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
    const day = days.find(d => d.date === item.item_date)
    if (day) day.items.push(item)
    else days.push({ date: item.item_date, items: [item] })
  }
  return days
}
