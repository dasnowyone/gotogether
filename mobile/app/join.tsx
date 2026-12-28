import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Button, Card, ErrorText, Field, LinkButton, Muted, Page } from '@/components/ui'
import { findCode, keepInvite } from '@/lib/invites'
import { useSession } from '@/lib/session'
import { boldStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'

type Invite = { code: string; trip_name: string; destination: string; inviter: string | null }
const BROKEN = 'This invite doesn\'t work. It may have expired. Ask for a new one.'

// ── SCREEN ──
// Works before signing in, so someone can see what they're invited to first.
export default function Join() {
  const router = useRouter()
  const session = useSession()
  const params = useLocalSearchParams<{ code?: string; token?: string }>()
  const given = params.code ?? params.token ?? ''
  const [text, setText]     = useState('')
  const [invite, setInvite] = useState<Invite | null>(null)
  const [error, setError]   = useState('')
  const [busy, setBusy]     = useState(false)

  const look = async (pasted: string) => {
    const code = findCode(pasted)
    if (!code) { setError('Paste the invite you were sent.'); return }
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc('preview_invite', { code })
    if (error) { console.error('Invite preview error:', error); setError('The invite couldn\'t be checked. Please try again.') }
    else if (!data.length) setError(BROKEN)
    else setInvite({ code, ...data[0] })
    setBusy(false)
  }
  useEffect(() => { if (given) look(given) }, [given])

  const join = async () => {
    if (!invite) return
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc('join_trip', { code: invite.code })
    if (error) {
      console.error('Join error:', error)
      setError(error.message.startsWith('This invite') ? BROKEN : 'You couldn\'t be added to the trip. Please try again.')
      setBusy(false)
      return
    }
    router.dismissTo('/')
    router.push(`/trips/${data}`)
  }

  // The trips list picks the invite up again once they're in.
  const signIn = async (page: '/login' | '/signup') => { await keepInvite(invite!.code); router.replace(page) }

  return (
    <Page>
      {!invite && (
        <Card>
          <Field label="Invite" value={text} onChangeText={setText} multiline placeholder="Paste the message or code you were sent" autoCapitalize="none" autoCorrect={false} />
          <ErrorText>{error}</ErrorText>
          <Button title={busy ? 'Checking...' : 'Continue'} onPress={() => look(text)} disabled={busy} />
        </Card>
      )}
      {invite && (
        <Card>
          <Muted>{invite.inviter || 'A friend'} invited you to</Muted>
          <Text style={{ ...boldStyle, fontSize: 21, marginTop: 4 }}>{invite.trip_name}</Text>
          <Muted>{invite.destination}</Muted>
          <View style={{ height: 16 }} />
          <ErrorText>{error}</ErrorText>
          {session
            ? <Button title={busy ? 'Joining...' : 'Join trip'} onPress={join} disabled={busy} />
            : (
              <>
                <Button title="Create an account to join" onPress={() => signIn('/signup')} />
                <View style={{ alignItems: 'center', marginTop: 10 }}><LinkButton title="I already have an account" onPress={() => signIn('/login')} /></View>
              </>
            )}
        </Card>
      )}
    </Page>
  )
}
