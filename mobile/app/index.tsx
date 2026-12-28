import { Stack, useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Logo } from '@/components/AuthPage'
import DateField from '@/components/DateField'
import { Button, Card, ErrorText, Field, FormEnd, LinkButton, Muted, Page, Select, Sheet } from '@/components/ui'
import { DEFAULT_CURRENCY, TRIP_CURRENCIES } from '@/lib/currency'
import { checkDates, formatRange, tripProgress, type TripDates } from '@/lib/dates'
import { takeInvite } from '@/lib/invites'
import { addReminders } from '@/lib/reminders'
import { useUserId } from '@/lib/session'
import { boldStyle, cardStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useActive, useNow } from '@/lib/useActive'

type TripRow = { id: string; name: string; destination: string; dates: string | null } & TripDates

// ── SCREEN ──
export default function Trips() {
  const router = useRouter()
  const now = useNow()
  const [trips, setTrips]   = useState<TripRow[] | null>(null)
  const [unread, setUnread] = useState(0)
  const [error, setError]   = useState('')
  const [adding, setAdding] = useState(false)

  // ── DATA ──
  const load = useCallback(async () => {
    const [list] = await Promise.all([
      supabase.from('trips').select('id, name, destination, dates, start_date, end_date').order('created_at', { ascending: false }).returns<TripRow[]>(),
      addReminders(),
    ])
    if (list.error) { console.error('Trips error:', list.error); setError('Your trips couldn\'t be loaded. Pull down to try again.') }
    else { setTrips(list.data); setError('') }
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false)
    setUnread(count ?? 0)
  }, [])
  useFocusEffect(useCallback(() => { load() }, [load]))
  // Someone who opened an invite and then signed in goes back to it.
  useEffect(() => { takeInvite().then(code => { if (code) router.push({ pathname: '/join', params: { code } }) }) }, [router])
  useActive(load)

  return (
    <>
      <Stack.Screen options={{
        headerTitle: () => <Logo size={22} />,
        headerRight: () => (
          <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: 8 }}>
            <LinkButton title={unread ? `Updates (${unread > 99 ? '99+' : unread})` : 'Updates'} label={unread ? `Updates, ${unread} unread` : 'Updates'} onPress={() => router.push('/updates')} />
            <LinkButton title="Profile" onPress={() => router.push('/profile')} />
          </View>
        ),
      }} />
      <Page onRefresh={load}>
        <ErrorText>{error}</ErrorText>
        {!trips && !error && <Muted>Loading...</Muted>}
        {trips?.length === 0 && <Card><Text style={boldStyle}>No trips yet</Text><Muted>Create one, or join with an invite from a friend.</Muted></Card>}
        {trips?.map(trip => (
          <Pressable key={trip.id} accessibilityRole="button" accessibilityLabel={trip.name} onPress={() => router.push(`/trips/${trip.id}`)}
            style={({ pressed }) => [cardStyle, pressed && { opacity: 0.7 }]}>
            <Text style={{ ...boldStyle, fontSize: 18 }}>{trip.name}</Text>
            <Muted>{trip.destination} · {trip.dates || 'Dates TBD'}</Muted>
            {tripProgress(trip, now) && <Muted small tone="#14785c">{tripProgress(trip, now)}</Muted>}
          </Pressable>
        ))}
        <View style={{ marginTop: 8, gap: 10 }}>
          <Button title="New trip" onPress={() => setAdding(true)} />
          <Button title="Join a trip" outline onPress={() => router.push('/join')} />
        </View>
      </Page>
      {adding && <NewTrip onClose={() => setAdding(false)} />}
    </>
  )
}

// ── COMPONENTS ──
function NewTrip({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const userId = useUserId()
  const [name, setName]               = useState('')
  const [destination, setDestination] = useState('')
  const [start, setStart]             = useState('')
  const [end, setEnd]                 = useState('')
  const [currency, setCurrency]       = useState(DEFAULT_CURRENCY)
  const [error, setError]             = useState('')
  const [saving, setSaving]           = useState(false)

  const create = async () => {
    if (!name.trim() || !destination.trim()) { setError('Add a trip name and a destination.'); return }
    const problem = checkDates(start, end)
    if (problem) { setError(problem); return }
    setSaving(true); setError('')
    // The database adds the creator as the trip's first member.
    const { data, error } = await supabase.from('trips').insert({
      name: name.trim(), destination: destination.trim(), created_by: userId, currency,
      ...(start && { start_date: start, end_date: end, dates: formatRange(start, end) }),
    }).select('id').single()
    if (error) {
      console.error('Create trip error:', error)
      setError('The trip couldn\'t be created. Please try again.')
      setSaving(false)
      return
    }
    onClose()
    router.push(`/trips/${data.id}`)
  }

  return (
    <Sheet title="New trip" visible onClose={onClose} busy={saving}>
      <Field label="Trip name" value={name} onChangeText={setName} maxLength={80} />
      <Field label="Destination" value={destination} onChangeText={setDestination} maxLength={80} />
      <DateField label="Start date" mode="date" value={start} onChange={setStart} />
      <DateField label="End date" mode="date" value={end} from={start} onChange={setEnd} />
      <Muted small>You can add dates later.</Muted>
      <View style={{ height: 14 }} />
      <Select label="Currency" value={currency} options={TRIP_CURRENCIES.map(c => ({ value: c.code, label: `${c.code} · ${c.name}` }))} onChange={setCurrency} />
      <FormEnd error={error} saving={saving} title="Create trip" busyTitle="Creating..." onSave={create} />
    </Sheet>
  )
}
