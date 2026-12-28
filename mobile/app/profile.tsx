import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import DeleteAccount from '@/components/DeleteAccount'
import { Card, ErrorText, Field, FormEnd, Heading, LinkButton, Muted, Page } from '@/components/ui'
import { PAY_SERVICES, cleanPayName, type PayNames } from '@/lib/payLinks'
import { useUserId } from '@/lib/session'
import { color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'

type Fields = { name: string; venmo: string; cashapp: string; paypal: string }

// ── SCREEN ──
export default function Profile() {
  const userId = useUserId()
  const [fields, setFields] = useState<Fields | null>(null)
  const [error, setError]   = useState('')
  const [saved, setSaved]   = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // ── DATA ──
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('name, venmo, cashapp, paypal').eq('id', userId).maybeSingle<PayNames & { name: string | null }>()
    if (error) { console.error('Profile error:', error); setError('Your profile couldn\'t be loaded. Pull down to try again.'); return }
    setError('')
    setFields({ name: data?.name ?? '', venmo: data?.venmo ?? '', cashapp: data?.cashapp ?? '', paypal: data?.paypal ?? '' })
  }, [userId])
  useEffect(() => { load() }, [load])

  const change = (key: keyof Fields) => (value: string) => { setFields(f => f && { ...f, [key]: value }); setSaved(false) }

  const save = async () => {
    if (!fields) return
    setSaved(false)
    if (!fields.name.trim()) { setError('Add your name so your group knows who you are.'); return }
    const names: Record<string, string | null> = {}
    for (const s of PAY_SERVICES) {
      const name = cleanPayName(fields[s.key])
      if (name && !s.pattern.test(name)) { setError(`Check your ${s.label} username. It should look like ${s.prefix}yourname.`); return }
      names[s.key] = name || null
    }
    setSaving(true); setError('')
    const { data, error } = await supabase.from('profiles').update({ name: fields.name.trim(), ...names }).eq('id', userId).select('id')
    if (error || !data.length) { console.error('Save profile error:', error); setError('Your profile couldn\'t be saved. Please try again.') }
    else setSaved(true)
    setSaving(false)
  }

  return (
    <Page onRefresh={fields ? undefined : load}>
      {!fields && (error ? <ErrorText>{error}</ErrorText> : <Muted>Loading...</Muted>)}
      {fields && (
        <Card>
          <Field label="Your name" value={fields.name} onChangeText={change('name')} maxLength={60} />
          <Heading>Get paid back</Heading>
          <Muted>Optional. People in your trips can see these and use them to open the app and pay you.</Muted>
          <View style={{ height: 14 }} />
          {PAY_SERVICES.map(s => (
            <Field key={s.key} label={`${s.label} username`} value={fields[s.key]} placeholder={`${s.prefix}yourname`} onChangeText={change(s.key)}
              autoCapitalize="none" autoCorrect={false} spellCheck={false} />
          ))}
          {saved && <View style={{ marginBottom: 12 }}><Muted tone={color.brandText}>Saved</Muted></View>}
          <FormEnd error={error} saving={saving} onSave={save} />
        </Card>
      )}
      <View style={{ alignItems: 'center', gap: 6 }}>
        <LinkButton title="Sign out" onPress={() => supabase.auth.signOut({ scope: 'local' })} />
        <LinkButton title="Delete account" danger onPress={() => setDeleting(true)} />
      </View>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
    </Page>
  )
}
