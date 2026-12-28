'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { addReminders } from '@/lib/reminders'

// ── COMPONENTS ──
// Link to the updates list, with the number of unread ones.
export default function UpdatesLink() {
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    let active = true
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      await addReminders()
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false)
      if (active) setUnread(count ?? 0)
    }
    load()
    document.addEventListener('visibilitychange', load)
    return () => { active = false; document.removeEventListener('visibilitychange', load) }
  }, [])

  return (
    <Link href="/updates" aria-label={unread ? `Updates, ${unread} unread` : 'Updates'}
      style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none',display:'inline-flex',alignItems:'center',gap:6}}>
      Updates
      {unread > 0 && (
        <span style={{background:'#c83232',color:'#fff',borderRadius:10,padding:'2px 7px',fontSize:12}}>{unread > 99 ? '99+' : unread}</span>
      )}
    </Link>
  )
}
