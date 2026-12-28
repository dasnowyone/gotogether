'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── TYPES ──
export type ChecklistItem = { id: string; title: string; assigned_to: string | null; done: boolean }
type Person = { id: string; name: string }
type Props = { tripId: string; userId: string; items: ChecklistItem[] | null; people: Person[]; onChange: () => Promise<void> }

// ── SCREEN ──
export default function ChecklistTab({ tripId, userId, items, people, onChange }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy]       = useState(false)
  const [ticked, setTicked]   = useState<{ id: string; done: boolean } | null>(null) // shows a tick before it's saved
  const [error, setError]     = useState('')

  if (!items) return <p role="alert" style={errorStyle}>The checklist couldn&apos;t be loaded. Refresh the page to try again.</p>

  // Runs a change, then reloads so everyone's latest changes show.
  const run = async (change: PromiseLike<{ data: unknown[] | null; error: unknown }>, gone: string) => {
    setBusy(true); setError('')
    const { data, error } = await change
    if (error) { console.error('Checklist error:', error); setError('That couldn\'t be saved. Please try again.') }
    else if (!data?.length) setError(gone)
    await onChange()
    setBusy(false)
    return !error
  }
  const table = () => supabase.from('checklist_items')
  const deleted = 'Someone else deleted this item.'

  const tick = async (item: ChecklistItem, done: boolean) => {
    setTicked({ id: item.id, done })
    await run(table().update({ done }).eq('id', item.id).select('id'), deleted)
    setTicked(null)
  }

  const row = (item: ChecklistItem) => editing === item.id ? (
    <ItemForm key={item.id} item={item} people={people} userId={userId} busy={busy} onCancel={() => setEditing(null)}
      onSave={async fields => { if (await run(table().update(fields).eq('id', item.id).select('id'), deleted)) setEditing(now => now === item.id ? null : now) }}
      onDelete={async () => {
        if (!window.confirm(`Delete "${item.title}" for everyone?`)) return
        if (await run(table().delete().eq('id', item.id).select('id'), deleted)) setEditing(now => now === item.id ? null : now)
      }} />
  ) : (
    <div key={item.id} style={{...cardStyle,padding:'14px 20px',display:'flex',alignItems:'center',gap:14}}>
      <input type="checkbox" aria-label={`${item.title} is ready`} style={{width:20,height:20,flexShrink:0,accentColor:'#1a9e7a'}} checked={ticked?.id === item.id ? ticked.done : item.done} disabled={busy}
        onChange={e => tick(item, e.target.checked)} />
      <div style={{flex:1,minWidth:0}}>
        <span style={{fontWeight:600,color:item.done ? '#666' : 'inherit',textDecoration:item.done ? 'line-through' : 'none'}}>{item.title}</span>
        <p style={{...mutedStyle,margin:'2px 0 0',color:item.assigned_to || item.done ? '#666' : '#9a5b00'}}>{who(item, people, userId)}</p>
        {!item.assigned_to && !item.done && (
          <button style={{...linkBtnStyle,padding:'6px 0 0'}} aria-label={`I'll bring ${item.title}`} disabled={busy}
            onClick={() => run(table().update({ assigned_to: userId }).eq('id', item.id).is('assigned_to', null).select('id'), 'Someone else just took this one.')}>I&apos;ll bring it</button>
        )}
      </div>
      <button style={linkBtnStyle} aria-label={`Edit ${item.title}`} onClick={() => { setError(''); setEditing(item.id) }}>Edit</button>
    </div>
  )

  const open = items.filter(i => !i.done)
  const done = items.filter(i => i.done)
  return (
    <>
      <ItemForm key={`new-${items.length}`} people={people} userId={userId} busy={busy}
        onSave={async fields => { await run(table().insert({ ...fields, trip_id: tripId }).select('id'), '') }} />
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      {!items.length && <div style={{...cardStyle,color:'#666'}}>Nothing on the list yet. Add what the group needs to bring.</div>}
      {open.map(row)}
      {done.length > 0 && <h2 style={{fontSize:16,margin:'20px 0 10px'}}>Ready ({done.length} of {items.length})</h2>}
      {done.map(row)}
    </>
  )
}

// ── COMPONENTS ──
type Fields = { title: string; assigned_to: string | null }
function ItemForm({ item, people, userId, busy, onSave, onCancel, onDelete }: {
  item?: ChecklistItem; people: Person[]; userId: string; busy: boolean
  onSave: (fields: Fields) => Promise<void>; onCancel?: () => void; onDelete?: () => void
}) {
  const [title, setTitle]   = useState(item?.title ?? '')
  const [person, setPerson] = useState(item?.assigned_to ?? '')
  const [error, setError]   = useState('')

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Add what\'s needed.'); return }
    setError('')
    await onSave({ title: title.trim(), assigned_to: person || null })
  }

  return (
    <form style={cardStyle} onSubmit={handleSave}>
      <label style={labelStyle}>{item ? 'Item' : 'What\'s needed?'}
        <input style={inputStyle} value={title} maxLength={120} placeholder={item ? undefined : 'Cooler, sunscreen, chargers'} onChange={e => setTitle(e.target.value)} />
      </label>
      <label style={labelStyle}>Who&apos;s bringing it?
        <select style={{...inputStyle,background:'#fff'}} value={person} onChange={e => setPerson(e.target.value)}>
          <option value="">Nobody yet</option>
          {people.map(p => <option key={p.id} value={p.id}>{p.id === userId ? `${p.name} (you)` : p.name}</option>)}
        </select>
      </label>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={busy}>{item ? 'Save' : 'Add to list'}</button>
        {onCancel && <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={busy}>Cancel</button>}
        {onDelete && <button type="button" style={{...linkBtnStyle,color:'#c83232',marginLeft:'auto'}} onClick={onDelete} disabled={busy}>Delete</button>}
      </div>
    </form>
  )
}

// ── HELPERS ──
function who(item: ChecklistItem, people: Person[], userId: string) {
  if (!item.assigned_to) return item.done ? 'Ready' : 'Nobody\'s bringing this yet'
  if (item.assigned_to === userId) return 'You\'re bringing this'
  return `${people.find(p => p.id === item.assigned_to)?.name ?? 'Someone'} is bringing this`
}
