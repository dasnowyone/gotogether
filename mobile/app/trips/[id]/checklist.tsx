import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Button, Card, ErrorText, Field, FormEnd, Heading, LinkButton, Muted, Page, Select, Sheet, Tick } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { boldStyle, color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'
import type { ChecklistItem } from '@/lib/types'

type Change = PromiseLike<{ data: unknown[] | null; error: unknown }>
const DELETED = 'Someone else deleted this item.'

// ── SCREEN ──
export default function Checklist() {
  const { checklist, userId, nameOf, reload } = useTrip()
  const [editing, setEditing] = useState<ChecklistItem | 'new' | null>(null)
  const [busy, setBusy]       = useState(false)
  const [ticked, setTicked]   = useState<{ id: string; done: boolean } | null>(null) // shows a tick before it's saved
  const [error, setError]     = useState('')

  // Runs a change, then reloads so everyone's latest changes show.
  const run = async (change: Change, gone: string) => {
    setBusy(true); setError('')
    const problem = await problemWith(change, gone)
    if (problem) setError(problem)
    await reload()
    setBusy(false)
  }
  const tick = async (item: ChecklistItem) => {
    setTicked({ id: item.id, done: !item.done })
    await run(supabase.from('checklist_items').update({ done: !item.done }).eq('id', item.id).select('id'), DELETED)
    setTicked(null)
  }

  const who = (item: ChecklistItem) => {
    if (!item.assigned_to) return item.done ? 'Ready' : 'Nobody\'s bringing this yet'
    return item.assigned_to === userId ? 'You\'re bringing this' : `${nameOf(item.assigned_to)} is bringing this`
  }

  const row = (item: ChecklistItem) => {
    const checked = ticked?.id === item.id ? ticked.done : item.done
    return (
      <Card key={item.id}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={`${item.title} is ready`} aria-checked={checked} disabled={busy} hitSlop={12} onPress={() => tick(item)}>
            <Tick checked={checked} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[boldStyle, checked && { color: color.muted, textDecorationLine: 'line-through' }]}>{item.title}</Text>
            <Muted tone={item.assigned_to || item.done ? color.muted : color.warning}>{who(item)}</Muted>
            {!item.assigned_to && !item.done && (
              <LinkButton title="I'll bring it" label={`I'll bring ${item.title}`} disabled={busy}
                onPress={() => run(supabase.from('checklist_items').update({ assigned_to: userId }).eq('id', item.id).is('assigned_to', null).select('id'), 'Someone else just took this one.')} />
            )}
          </View>
          <LinkButton title="Edit" label={`Edit ${item.title}`} onPress={() => { setError(''); setEditing(item) }} />
        </View>
      </Card>
    )
  }

  const done = checklist.filter(i => i.done)
  return (
    <Page onRefresh={reload}>
      <View style={{ marginBottom: 14 }}><Button title="Add to list" onPress={() => { setError(''); setEditing('new') }} /></View>
      <ErrorText>{error}</ErrorText>
      {!checklist.length && <Card><Muted>Nothing on the list yet. Add what the group needs to bring.</Muted></Card>}
      {checklist.filter(i => !i.done).map(row)}
      {done.length > 0 && <Heading>{`Ready (${done.length} of ${checklist.length})`}</Heading>}
      {done.map(row)}
      {editing && <ChecklistForm item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Page>
  )
}

// ── COMPONENTS ──
function ChecklistForm({ item, onClose }: { item?: ChecklistItem; onClose: () => void }) {
  const { trip, people, userId, reload } = useTrip()
  const [title, setTitle]   = useState(item?.title ?? '')
  const [person, setPerson] = useState(item?.assigned_to ?? '')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)
  const table = supabase.from('checklist_items')

  const run = async (change: Change) => {
    setSaving(true); setError('')
    const problem = await problemWith(change, DELETED)
    if (problem) { setError(problem); setSaving(false); return }
    await reload(); onClose()
  }
  const save = () => {
    if (!title.trim()) { setError('Add what\'s needed.'); return }
    const fields = { title: title.trim(), assigned_to: person || null }
    run(item ? table.update(fields).eq('id', item.id).select('id') : table.insert({ ...fields, trip_id: trip.id }).select('id'))
  }

  return (
    <Sheet title={item ? 'Edit item' : 'Add to list'} visible busy={saving} onClose={() => { onClose(); reload() }}>
      <Field label={item ? 'Item' : 'What\'s needed?'} value={title} onChangeText={setTitle} maxLength={120} placeholder="Cooler, sunscreen, chargers" />
      <Select label="Who's bringing it?" value={person} onChange={setPerson}
        options={[{ value: '', label: 'Nobody yet' }, ...people.map(p => ({ value: p.id, label: p.id === userId ? `${p.name} (you)` : p.name }))]} />
      <FormEnd error={error} saving={saving} title={item ? 'Save' : 'Add'} onSave={save}
        onDelete={item && (() => confirm(`Delete "${item.title}"?`, 'It goes for everyone on the trip.', 'Delete', () => run(table.delete().eq('id', item.id).select('id'))))} />
    </Sheet>
  )
}

// ── HELPERS ──
async function problemWith(change: Change, gone: string) {
  const { data, error } = await change
  if (error) { console.error('Checklist error:', error); return 'That couldn\'t be saved. Please try again.' }
  return data?.length ? null : gone
}
