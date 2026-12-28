import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import AuthPage from '@/components/AuthPage'
import { Field, FormEnd, LinkButton } from '@/components/ui'
import { supabase } from '@/lib/supabase'

// ── SCREEN ──
export default function Login() {
  const router = useRouter()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [busy, setBusy]         = useState(false)

  // Once signed in, the app switches to the trips list by itself.
  const signIn = async () => {
    if (busy) return
    if (!email.trim() || !password) { setError('Enter your email and password.'); return }
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) { setError(error.message); setBusy(false) }
  }

  return (
    <AuthPage intro="Plan trips together, without the chaos">
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={signIn} />
      <FormEnd error={error} saving={busy} title="Sign in" busyTitle="Signing in..." onSave={signIn} />
      <View style={{ alignItems: 'center', marginTop: 10 }}>
        <LinkButton title="Create an account" onPress={() => router.replace('/signup')} />
        <LinkButton title="I have an invite" onPress={() => router.push('/join')} />
      </View>
    </AuthPage>
  )
}
