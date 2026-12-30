import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'
import type { Idea, Item } from '@/lib/types'

// ── SAVING AN ITINERARY ITEM ──
// Shared by the forms for plans and for travel: who's joining, saving, deleting and what went wrong.
export function useItemForm({ item, idea, joining, onClose }: { item?: Item; idea?: Idea; joining: string[]; onClose: () => void }) {
  const { trip, people, reload } = useTrip()
  const [before]              = useState(item ? joining : people.map(p => p.id)) // a new item starts with everyone
  const [going, setGoing]     = useState(joining)
  const [savedId, setSavedId] = useState(item?.id) // so a retry never adds the item twice
  const [error, setError]     = useState('')
  const [saving, setSaving]   = useState(false)

  const fail = (message: string, cause: unknown) => { console.error('Itinerary error:', cause); setError(message); setSaving(false) }

  const save = async (fields: Partial<Item> & { title: string }) => {
    if (!going.length) { setError('Choose at least one person who\'s joining.'); return }
    setSaving(true); setError('')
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

  return { going, setGoing, error, setError, saving, save, remove }
}
