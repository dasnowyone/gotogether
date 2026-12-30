import { useState } from 'react'
import { Linking, Share, Text, View } from 'react-native'
import DateField from '@/components/DateField'
import ReminderSettings from '@/components/ReminderSettings'
import { Button, Card, ErrorText, Field, FormEnd, Heading, LinkButton, Muted, Page, Sheet } from '@/components/ui'
import { checkDates, formatRange, planFor, tripProgress } from '@/lib/dates'
import { canRecap, recapText } from '@/lib/recap'
import { boldStyle, color, rowStyle, textStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { dayByDay, entryKey, entryPlace, entryTimes, type Entry } from '@/lib/travel'
import { useTrip } from '@/lib/trip'
import type { Item } from '@/lib/types'
import { useNow } from '@/lib/useActive'

// ── SCREEN ──
export default function Today() {
  const { trip, items, itemPeople, expenses, people, userId, isOrganizer, reload } = useTrip()
  const now = useNow()
  const [editing, setEditing] = useState(false)
  const [recap, setRecap]     = useState<string | null>(null)
  const progress = tripProgress(trip, now)

  // Nobody chosen for an item means everyone is joining.
  const mine = (item: Item) => {
    const chosen = itemPeople.filter(p => p.item_id === item.id)
    return !chosen.length || chosen.some(p => p.user_id === userId)
  }
  const plan = planFor(dayByDay(items), mine, now)

  return (
    <Page onRefresh={reload}>
      <Card>
        <Muted>{trip.destination} · {trip.dates || 'Dates TBD'}</Muted>
        <View style={{ ...rowStyle, marginTop: 6 }}>
          {progress
            ? <Text style={{ ...boldStyle, fontSize: 21, flexShrink: 1 }}>{progress}</Text>
            : <Text style={{ ...textStyle, color: color.muted, flexShrink: 1 }}>{isOrganizer ? 'Add the trip dates to see a countdown.' : 'The organizer hasn\'t added the trip dates yet.'}</Text>}
          {isOrganizer && <LinkButton title={progress ? 'Change dates' : 'Add dates'} onPress={() => setEditing(true)} />}
        </View>
      </Card>

      {plan.now.map(item => <PlanCard key={entryKey(item)} label="Now" item={item} />)}
      {plan.next && <PlanCard label={`Up next, ${plan.nextDay}`} item={plan.next} />}
      {plan.rest.length > 0 && <Heading>Also today</Heading>}
      {plan.rest.map(item => (
        <PlanCard key={entryKey(item)} item={item} label={!mine(item) ? 'You\'re not joining' : plan.isOver(item) ? 'Earlier' : undefined} faded={!mine(item) || plan.isOver(item)} />
      ))}
      {!plan.now.length && !plan.next && !plan.rest.length && <Card><Muted>Nothing coming up. Add plans with a date under Itinerary.</Muted></Card>}

      {canRecap(trip, items, expenses, now) && (
        <View style={{ marginVertical: 8 }}><Button title="Trip recap" outline onPress={() => setRecap(recapText(trip, items, expenses, people.map(p => p.name), now))} /></View>
      )}
      <ReminderSettings tripId={trip.id} userId={userId} />

      {editing && <DatesForm onClose={() => setEditing(false)} />}
      {recap !== null && <Recap text={recap} onChange={setRecap} onClose={() => setRecap(null)} />}
    </Page>
  )
}

// ── COMPONENTS ──
function PlanCard({ item, label, faded }: { item: Entry; label?: string; faded?: boolean }) {
  const times = entryTimes(item)
  const place = entryPlace(item)
  return (
    <Card faded={faded}>
      {label && <Text style={{ color: faded ? color.muted : color.brandText, fontSize: 13, fontWeight: '600', marginBottom: 4 }}>{label}</Text>}
      <Text style={{ ...boldStyle, fontSize: 18 }}>{item.title}</Text>
      {!!times && <Muted>{times}</Muted>}
      {!!place && (
        <View style={rowStyle}>
          <View style={{ flexShrink: 1 }}><Muted>{place}</Muted></View>
          {item.kind !== 'flight' && <LinkButton title="Map" label={`Map of ${place}`} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`)} />}
        </View>
      )}
      {!!item.sub && <Muted>{item.sub}</Muted>}
      {!!item.confirmation && <Muted>Confirmation: {item.confirmation}</Muted>}
    </Card>
  )
}

function DatesForm({ onClose }: { onClose: () => void }) {
  const { trip, reload } = useTrip()
  const [start, setStart]   = useState(trip.start_date ?? '')
  const [end, setEnd]       = useState(trip.end_date ?? '')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const problem = checkDates(start, end)
    if (problem) { setError(problem); return }
    setSaving(true); setError('')
    const { data, error } = await supabase.from('trips')
      .update({ start_date: start || null, end_date: end || null, dates: start ? formatRange(start, end) : 'Dates TBD' }).eq('id', trip.id).select('id')
    if (error || !data.length) {
      console.error('Save dates error:', error)
      setError('The dates couldn\'t be saved. Please try again.')
      setSaving(false)
      return
    }
    await reload(); onClose()
  }

  return (
    <Sheet title="Trip dates" visible onClose={onClose} busy={saving}>
      <DateField label="Start date" mode="date" value={start} onChange={setStart} />
      <DateField label="End date" mode="date" value={end} from={start} onChange={setEnd} />
      <FormEnd error={error} saving={saving} onSave={save} />
    </Sheet>
  )
}

// A summary to send with the phone's share menu. It can be edited first.
function Recap({ text, onChange, onClose }: { text: string; onChange: (text: string) => void; onClose: () => void }) {
  const [error, setError] = useState('')
  const share = async () => {
    setError('')
    try { await Share.share({ message: text }) } catch (err) { console.error('Share error:', err); setError('Sharing didn\'t work. Please try again.') }
  }
  return (
    <Sheet title="Trip recap" visible onClose={onClose}>
      <Field label="Message" value={text} onChangeText={onChange} multiline style={{ minHeight: 260 }} />
      <Muted>You can edit this before you send it. It doesn&apos;t say who paid or who owes whom.</Muted>
      <View style={{ height: 14 }} />
      <ErrorText>{error}</ErrorText>
      <Button title="Share" onPress={share} />
    </Sheet>
  )
}
