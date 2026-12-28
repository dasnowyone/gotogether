import { useState } from 'react'
import { Text, View } from 'react-native'
import DateField from '@/components/DateField'
import { Check, Field, FormEnd, Muted, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { labelStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'
import type { Idea, Item } from '@/lib/types'

// ── ITINERARY ITEM FORM ──
// Adds a plan, edits one, or turns an idea into one.
export default function ItemForm({ item, idea, joining, hasCosts, onClose }: { item?: Item; idea?: Idea; joining: string[]; hasCosts: boolean; onClose: () => void }) {
  const { trip, people, reload } = useTrip()
  const [title, setTitle]               = useState(item?.title ?? idea?.title ?? '')
  const [date, setDate]                 = useState(item?.item_date ?? '')
  const [start, setStart]               = useState(item?.start_time?.slice(0, 5) ?? '')
  const [end, setEnd]                   = useState(item?.end_time?.slice(0, 5) ?? '')
  const [location, setLocation]         = useState(item?.location ?? '')
  const [confirmation, setConfirmation] = useState(item?.confirmation ?? '')
  const [notes, setNotes]               = useState(item?.sub ?? idea?.meta ?? '')
  const [before]                        = useState(joining)
  const [going, setGoing]               = useState(joining)
  const [savedId, setSavedId]           = useState(item?.id) // so a retry never adds the item twice
  const [error, setError]               = useState('')
  const [saving, setSaving]             = useState(false)

  const fail = (message: string, cause: unknown) => { console.error('Itinerary error:', cause); setError(message); setSaving(false) }

  const save = async () => {
    if (!title.trim()) { setError('Add a title.'); return }
    if (end && !start) { setError('Add a start time, or clear the end time.'); return }
    if (!going.length) { setError('Choose at least one person who\'s joining.'); return }
    setSaving(true); setError('')
    const fields = {
      title: title.trim(), item_date: date || null, start_time: start || null, end_time: end || null,
      location: location.trim() || null, confirmation: confirmation.trim() || null, sub: notes.trim() || null,
    }
    const { data, error } = savedId
      ? await supabase.from('itinerary_items').update(fields).eq('id', savedId).select('id')
      : await supabase.from('itinerary_items').insert({ ...fields, trip_id: trip.id, section: 'day' }).select('id')
    if (error || !data.length) return fail(error ? 'This couldn\'t be saved. Please try again.' : 'Someone else deleted this item.', error)
    const id: string = data[0].id
    setSavedId(id)
    if (going.length !== before.length || going.some(p => !before.includes(p))) {
      const { error } = await supabase.rpc('set_item_people', { for_item: id, people: going.length === people.length ? [] : going })
      if (error) return fail('The item was saved, but who\'s joining wasn\'t. Please try again.', error)
    }
    // A planned idea leaves the voting list.
    if (idea) {
      const { error } = await supabase.from('votes').update({ item_id: id }).eq('id', idea.id)
      if (error) console.error('Link idea error:', error)
    }
    await reload(); onClose()
  }

  const remove = async () => {
    setSaving(true); setError('')
    const { error } = await supabase.from('itinerary_items').delete().eq('id', item!.id)
    if (error) return fail('This couldn\'t be deleted. Please try again.', error)
    await reload(); onClose()
  }

  return (
    <Sheet title={item ? 'Edit plan' : 'Add to itinerary'} visible busy={saving} onClose={() => { onClose(); reload() }}>
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={120} />
      <DateField label="Date" mode="date" value={date} from={trip.start_date ?? undefined} onChange={setDate} />
      <DateField label="Start time" mode="time" value={start} onChange={setStart} />
      <DateField label="End time" mode="time" value={end} from={start} onChange={setEnd} />
      <Field label="Location" value={location} onChangeText={setLocation} maxLength={200} />
      <Field label="Confirmation number" value={confirmation} onChangeText={setConfirmation} maxLength={60} autoCapitalize="characters" autoCorrect={false} />
      <Field label="Notes" value={notes} onChangeText={setNotes} maxLength={1000} multiline />
      {people.length > 1 && (
        <View style={{ marginBottom: 14 }}>
          <Text style={labelStyle}>Who&apos;s joining</Text>
          {people.map(p => (
            <Check key={p.id} label={p.name} checked={going.includes(p.id)} onChange={on => setGoing(ids => on ? [...ids, p.id] : ids.filter(id => id !== p.id))} />
          ))}
          {hasCosts && <Muted small>Costs you already added won&apos;t change. Edit them under Expenses.</Muted>}
        </View>
      )}
      <FormEnd error={error} saving={saving} onSave={save} onDelete={item && (() => confirm(`Delete "${item.title}"?`, 'It goes for everyone on the trip.', 'Delete', remove))} />
    </Sheet>
  )
}
