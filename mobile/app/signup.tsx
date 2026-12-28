import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import AuthPage from '@/components/AuthPage'
import { Field, FormEnd, LinkButton, Muted } from '@/components/ui'
import { color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'

// ── SCREEN ──
export default function Signup() {
  const router = useRouter()
  const [name, setName]         = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [checkEmail, setCheck]  = useState(false)
  const [busy, setBusy]         = useState(false)

  const signUp = async () => {
    if (busy) return
    if (!name.trim()) { setError('Add your name so your group knows who you are.'); return }
    if (!email.trim() || !password) { setError('Enter your email and a password.'); return }
    setBusy(true); setError('')
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } })
    if (error) setError(error.message)
    // Supabase may be set to confirm emails first. Otherwise they're signed in now.
    else if (!data.session) setCheck(true)
    setBusy(false)
  }

  if (checkEmail) return (
    <AuthPage intro="Almost there">
      <Muted tone={color.text}>Check your email to confirm your account, then come back here and sign in.</Muted>
      <LinkButton title="Sign in" onPress={() => router.replace('/login')} />
    </AuthPage>
  )

  return (
    <AuthPage intro="Create your account">
      <Field label="Your name" value={name} onChangeText={setName} maxLength={60} autoComplete="name" textContentType="name" />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={signUp} />
      <FormEnd error={error} saving={busy} title="Create account" busyTitle="Creating account..." onSave={signUp} />
      <View style={{ alignItems: 'center', marginTop: 10 }}><LinkButton title="I already have an account" onPress={() => router.replace('/login')} /></View>
    </AuthPage>
  )
}
