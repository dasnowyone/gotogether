'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { addReminders } from '@/lib/reminders'
import { cardStyle, columnStyle, errorStyle, mutedStyle, pageStyle } from '@/lib/styles'

// ── TYPES ──
type Update = {
  id: string; trip_id: string | null; title: string | null; body: string | null
  read: boolean; created_at: string; trips: { name: string } | null
}

// ── SCREEN ──
export default function UpdatesPage() {
  const user = useUser()
  const [updates, setUpdates] = useState<Update[] | null>(null)
  const [error, setError]     = useState(false)

  // ── DATA ──
  useEffect(() => {
    if (!user) return
    let active = true
    const load = async () => {
      await addReminders()
      const { data, error } = await supabase
        .from('notifications')
        .select('id, trip_id, title, body, read, created_at, trips(name)')
        .order('created_at', { ascending: false })
        .limit(50)
        .returns<Update[]>()
      if (!active) return
      if (error) { console.error('Updates error:', error); setError(true); return }
      setUpdates(data)
      // Seen now, so clear the unread count. New ones stay highlighted until the next visit.
      if (data.length) {
        const { error: readError } = await supabase
          .from('notifications').update({ read: true }).eq('read', false).lte('created_at', data[0].created_at)
        if (readError) console.error('Mark read error:', readError)
      }
    }
    load()
    return () => { active = false }
  }, [user])

  return (
    <main style={pageStyle}>
      <div style={columnStyle}>
        <Link href="/trips" style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none'}}>← Your trips</Link>
        <h1 style={{fontSize:24,margin:'16px 0'}}>Updates</h1>
        {error && <p role="alert" style={errorStyle}>Your updates couldn&apos;t be loaded. Refresh the page to try again.</p>}
        {!updates && !error && <p style={mutedStyle}>Loading...</p>}
        {updates?.length === 0 && <div style={{...cardStyle,color:'#666'}}>No updates yet. Changes to your trips will show up here.</div>}
        {updates?.map(update => (
          <Link key={update.id} href={update.trip_id ? `/trips/${update.trip_id}` : '/trips'}
            style={{...cardStyle,display:'block',color:'inherit',textDecoration:'none',background:update.read ? '#fff' : '#fffbe8'}}>
            <strong>{update.title}</strong>
            {update.body && <p style={mutedStyle}>{update.body}</p>}
            <p style={{...mutedStyle,fontSize:12}}>{update.trips?.name && `${update.trips.name} · `}{formatWhen(update.created_at)}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}

// ── HELPERS ──
function formatWhen(time: string) {
  return new Date(time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}
