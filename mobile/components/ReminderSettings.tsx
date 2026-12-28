import { useEffect, useState } from 'react'
import { Card, Check, ErrorText, Heading, Muted } from '@/components/ui'
import { supabase } from '@/lib/supabase'

type Settings = { morning_enabled: boolean; evening_enabled: boolean }

// ── COMPONENTS ──
// Your own reminders for this trip. They're on until you turn them off.
export default function ReminderSettings({ tripId, userId }: { tripId: string; userId: string }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')

  useEffect(() => {
    let active = true
    supabase.from('reminder_settings').select('morning_enabled, evening_enabled').eq('trip_id', tripId).eq('user_id', userId).maybeSingle<Settings>()
      .then(({ data, error }) => {
        if (error) { console.error('Reminder settings error:', error); return }
        if (active) setSettings({ morning_enabled: data?.morning_enabled ?? true, evening_enabled: data?.evening_enabled ?? true })
      })
    return () => { active = false }
  }, [tripId, userId])

  const change = async (next: Settings) => {
    const before = settings
    setSettings(next); setSaving(true); setError('')
    const { error } = await supabase.from('reminder_settings').upsert({ trip_id: tripId, user_id: userId, ...next }, { onConflict: 'trip_id,user_id' })
    if (error) { console.error('Save reminders error:', error); setSettings(before); setError('That couldn\'t be saved. Please try again.') }
    setSaving(false)
  }

  if (!settings) return null
  return (
    <Card>
      <Heading first>Your reminders</Heading>
      <Check label="Morning: today's plan" checked={settings.morning_enabled} disabled={saving} onChange={on => change({ ...settings, morning_enabled: on })} />
      <Check label="Evening: tomorrow's plan" checked={settings.evening_enabled} disabled={saving} onChange={on => change({ ...settings, evening_enabled: on })} />
      <Muted small>These show in Updates when you open the app.</Muted>
      <ErrorText>{error}</ErrorText>
    </Card>
  )
}
