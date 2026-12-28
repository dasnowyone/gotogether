'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { PAY_SERVICES, cleanPayName, type PayNames } from '@/lib/payLinks'
import { btnStyle, cardStyle, columnStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle, pageStyle } from '@/lib/styles'

type Fields = { name: string; venmo: string; cashapp: string; paypal: string }

// ── SCREEN ──
export default function ProfilePage() {
  const user = useUser()
  const router = useRouter()
  const [fields, setFields] = useState<Fields | null>(null)
  const [error, setError]   = useState('')
  const [saved, setSaved]   = useState(false)
  const [saving, setSaving] = useState(false)

  // ── DATA ──
  useEffect(() => {
    if (!user) return
    let active = true
    supabase.from('profiles').select('name, venmo, cashapp, paypal').eq('id', user.id).maybeSingle<PayNames & { name: string | null }>()
      .then(({ data, error }) => {
        if (!active) return
        if (error) { console.error('Profile error:', error); setError('Your profile couldn\'t be loaded. Refresh the page to try again.'); return }
        setFields({ name: data?.name ?? '', venmo: data?.venmo ?? '', cashapp: data?.cashapp ?? '', paypal: data?.paypal ?? '' })
      })
    return () => { active = false }
  }, [user])

  const change = (key: keyof Fields, value: string) => {
    setFields(f => f && { ...f, [key]: value })
    setSaved(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !fields) return
    setSaved(false)
    if (!fields.name.trim()) { setError('Add your name so your group knows who you are.'); return }
    const names: Record<string, string | null> = {}
    for (const s of PAY_SERVICES) {
      const name = cleanPayName(fields[s.key])
      if (name && !s.pattern.test(name)) { setError(`Check your ${s.label} username. It should look like ${s.prefix}yourname.`); return }
      names[s.key] = name || null
    }
    setSaving(true); setError('')
    const { data, error } = await supabase.from('profiles').update({ name: fields.name.trim(), ...names }).eq('id', user.id).select('id')
    if (error || !data.length) {
      console.error('Save profile error:', error)
      setError('Your profile couldn\'t be saved. Please try again.')
    } else {
      setSaved(true)
    }
    setSaving(false)
  }

  const signOut = async () => {
    await supabase.auth.signOut({ scope: 'local' }) // this device only
    router.replace('/login')
  }

  return (
    <main style={pageStyle}>
      <div style={columnStyle}>
        <Link href="/trips" style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none'}}>← Your trips</Link>
        <h1 style={{fontSize:24,margin:'16px 0'}}>Profile</h1>
        {!fields && !error && <p style={mutedStyle}>Loading...</p>}
        {!fields && error && <p role="alert" style={errorStyle}>{error}</p>}
        {fields && (
          <form style={cardStyle} onSubmit={handleSave}>
            <label style={labelStyle}>Your name
              <input style={inputStyle} value={fields.name} maxLength={60} onChange={e => change('name', e.target.value)} />
            </label>
            <h2 style={{fontSize:16,margin:'8px 0 0'}}>Get paid back</h2>
            <p style={{...mutedStyle,marginBottom:14}}>Optional. People in your trips can see these and use them to open the app and pay you.</p>
            {PAY_SERVICES.map(s => (
              <label key={s.key} style={labelStyle}>{s.label} username
                <input style={inputStyle} value={fields[s.key]} placeholder={`${s.prefix}yourname`} autoCapitalize="none" autoCorrect="off"
                  spellCheck={false} onChange={e => change(s.key, e.target.value)} />
              </label>
            ))}
            {error && <p role="alert" style={errorStyle}>{error}</p>}
            {saved && <p role="status" style={{color:'#14785c',fontSize:14,margin:'0 0 12px'}}>Saved</p>}
            <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </form>
        )}
        <button style={linkBtnStyle} onClick={signOut}>Sign out</button>
      </div>
    </main>
  )
}
