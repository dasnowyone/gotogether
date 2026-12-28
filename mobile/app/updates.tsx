import { useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { Card, ErrorText, Muted, Page } from '@/components/ui'
import { addReminders } from '@/lib/reminders'
import { boldStyle, cardStyle, color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useActive } from '@/lib/useActive'

type Update = {
  id: string; trip_id: string | null; title: string | null; body: string | null
  read: boolean; created_at: string; trips: { name: string } | null
}

// ── SCREEN ──
export default function Updates() {
  const router = useRouter()
  const [updates, setUpdates] = useState<Update[] | null>(null)
  const [error, setError]     = useState('')

  // ── DATA ──
  const load = useCallback(async () => {
    await addReminders()
    const { data, error } = await supabase.from('notifications').select('id, trip_id, title, body, read, created_at, trips(name)')
      .order('created_at', { ascending: false }).limit(50).returns<Update[]>()
    if (error) { console.error('Updates error:', error); setError('Your updates couldn\'t be loaded. Pull down to try again.'); return }
    setUpdates(data); setError('')
    // Seen now, so clear the unread count. New ones stay highlighted until the next visit.
    if (data.length) {
      const { error: readError } = await supabase.from('notifications').update({ read: true }).eq('read', false).lte('created_at', data[0].created_at)
      if (readError) console.error('Mark read error:', readError)
    }
  }, [])
  useEffect(() => { load() }, [load])
  useActive(load)

  return (
    <Page onRefresh={load}>
      <ErrorText>{error}</ErrorText>
      {!updates && !error && <Muted>Loading...</Muted>}
      {updates?.length === 0 && <Card><Muted>No updates yet. Changes to your trips will show up here.</Muted></Card>}
      {updates?.map(update => (
        <Pressable key={update.id} accessibilityRole="button" disabled={!update.trip_id} onPress={() => router.push(`/trips/${update.trip_id}`)}
          style={({ pressed }) => [cardStyle, { backgroundColor: update.read ? '#fff' : color.highlight }, pressed && { opacity: 0.7 }]}>
          <Text style={boldStyle}>{update.title}</Text>
          {!!update.body && <Muted>{update.body}</Muted>}
          <Muted small>{update.trips?.name ? `${update.trips.name} · ` : ''}{formatWhen(update.created_at)}</Muted>
        </Pressable>
      ))}
    </Page>
  )
}

// ── HELPERS ──
const formatWhen = (time: string) =>
  new Date(time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
