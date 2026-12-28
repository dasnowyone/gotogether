'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { cardStyle, errorStyle, mutedStyle } from '@/lib/styles'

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
    const { error } = await supabase.from('reminder_settings')
      .upsert({ trip_id: tripId, user_id: userId, ...next }, { onConflict: 'trip_id,user_id' })
    if (error) { console.error('Save reminders error:', error); setSettings(before); setError('That couldn\'t be saved. Please try again.') }
    setSaving(false)
  }

  if (!settings) return null
  return (
    <fieldset style={{...cardStyle,border:'none',margin:'20px 0 12px'}}>
      <legend style={{float:'left',width:'100%',padding:0,fontSize:16,fontWeight:700,marginBottom:6}}>Your reminders</legend>
      {([['morning_enabled', 'Morning: today\'s plan'], ['evening_enabled', 'Evening: tomorrow\'s plan']] as const).map(([key, label]) => (
        <label key={key} style={{clear:'both',display:'flex',alignItems:'center',gap:10,fontSize:15,padding:'8px 0'}}>
          <input type="checkbox" checked={settings[key]} disabled={saving} onChange={e => change({ ...settings, [key]: e.target.checked })} />{label}
        </label>
      ))}
      <p style={{...mutedStyle,fontSize:13}}>These show in Updates when you open the app.</p>
      {error && <p role="alert" style={{...errorStyle,marginTop:8}}>{error}</p>}
    </fieldset>
  )
}
