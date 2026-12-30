import { useState } from 'react'
import DateField from '@/components/DateField'
import Joining from '@/components/Joining'
import { Field, FormEnd, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { useTrip } from '@/lib/trip'
import type { Idea, Item } from '@/lib/types'
import { useItemForm } from '@/lib/useItemForm'

// ── ITINERARY ITEM FORM ──
// Adds a plan, edits one, or turns an idea into one.
export default function ItemForm({ item, idea, joining, hasCosts, onClose }: { item?: Item; idea?: Idea; joining: string[]; hasCosts: boolean; onClose: () => void }) {
  const { trip, reload } = useTrip()
  const [title, setTitle]               = useState(item?.title ?? idea?.title ?? '')
  const [date, setDate]                 = useState(item?.item_date ?? '')
  const [start, setStart]               = useState(item?.start_time?.slice(0, 5) ?? '')
  const [end, setEnd]                   = useState(item?.end_time?.slice(0, 5) ?? '')
  const [location, setLocation]         = useState(item?.location ?? '')
  const [confirmation, setConfirmation] = useState(item?.confirmation ?? '')
  const [notes, setNotes]               = useState(item?.sub ?? idea?.meta ?? '')
  const { going, setGoing, error, setError, saving, save, remove } = useItemForm({ item, idea, joining, onClose })

  const submit = () => {
    if (!title.trim()) { setError('Add a title.'); return }
    if (end && !start) { setError('Add a start time, or clear the end time.'); return }
    save({
      title: title.trim(), item_date: date || null, start_time: start || null, end_time: end || null,
      location: location.trim() || null, confirmation: confirmation.trim() || null, sub: notes.trim() || null,
    })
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
      <Joining label="Who's joining" going={going} onChange={setGoing} hasCosts={hasCosts} />
      <FormEnd error={error} saving={saving} onSave={submit} onDelete={item && (() => confirm(`Delete "${item.title}"?`, 'It goes for everyone on the trip.', 'Delete', remove))} />
    </Sheet>
  )
}
