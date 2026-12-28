import { useState } from 'react'
import { Share, View } from 'react-native'
import { Button, ErrorText, Muted } from '@/components/ui'
import { inviteMessage } from '@/lib/invites'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'

// ── COMPONENTS ──
// Makes an invite and opens the phone's share menu, so it can go by text, WhatsApp or anything else.
export default function InvitePeople() {
  const { trip } = useTrip()
  const [error, setError] = useState('')
  const [busy, setBusy]   = useState(false)

  const invite = async () => {
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc('create_invite', { for_trip: trip.id })
    if (error) { console.error('Invite error:', error); setError('The invite couldn\'t be made. Please try again.') }
    else {
      try { await Share.share({ message: inviteMessage(trip.name, data) }) }
      catch (err) { console.error('Share error:', err); setError('Sharing didn\'t work. Please try again.') }
    }
    setBusy(false)
  }

  return (
    <View style={{ marginBottom: 16 }}>
      <Button title={busy ? 'Making invite...' : 'Invite people'} onPress={invite} disabled={busy} />
      <Muted small>Anyone with the invite can join this trip for the next 7 days.</Muted>
      <ErrorText>{error}</ErrorText>
    </View>
  )
}
