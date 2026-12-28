'use client'
import { useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Item } from '@/components/ItineraryTab'
import { googleLink } from '@/lib/calendar'
import { formatDay, formatTimes } from '@/lib/dates'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── SCREEN ──
// `items` are the dated plans you're joining.
export default function AddToCalendar({ tripId, items, onClose }: { tripId: string; items: Item[]; onClose: () => void }) {
  const [zones]           = useState(listZones)
  const [zone, setZone]   = useState(zones.here)
  const [error, setError] = useState('')
  const form              = useRef<HTMLFormElement>(null)
  const token             = useRef<HTMLInputElement>(null)

  const download = async () => {
    setError('')
    const { data } = await supabase.auth.getSession() // renews an expired sign-in first
    if (!data.session || !form.current || !token.current) { setError('Sign in again to add your plans.'); return }
    token.current.value = data.session.access_token
    form.current.submit()
    token.current.value = ''
  }

  return (
    <section style={cardStyle}>
      <h2 style={{fontSize:16,margin:'0 0 12px'}}>Add to calendar</h2>
      <label style={labelStyle}>Time zone at your destination
        <select style={{...inputStyle,background:'#fff'}} value={zone} onChange={e => setZone(e.target.value)}>
          {zones.all.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
        </select>
      </label>

      <h3 style={{fontSize:14,margin:'4px 0'}}>Apple Calendar or Outlook</h3>
      <p style={{...mutedStyle,marginBottom:10}}>Adds everything at once. Open the file if it doesn&apos;t open by itself.</p>
      <form ref={form} method="post" action="/api/calendar">
        <input ref={token} type="hidden" name="token" />
        <input type="hidden" name="tripId" value={tripId} />
        <input type="hidden" name="zone" value={zone} />
        <button type="button" style={btnStyle} onClick={download}>Get calendar file</button>
      </form>
      {error && <p role="alert" style={{...errorStyle,marginTop:12}}>{error}</p>}

      <h3 style={{fontSize:14,margin:'20px 0 4px'}}>Google Calendar</h3>
      <p style={{...mutedStyle,marginBottom:6}}>Tap a plan, then save it in Google Calendar.</p>
      {items.map(item => (
        <a key={item.id} href={googleLink(item, zone)} target="_blank" rel="noreferrer"
          style={{display:'block',padding:'10px 0',borderTop:'1px solid #e8f1ee',color:'inherit',textDecoration:'none'}}>
          <span style={{color:'#14785c',fontWeight:600}}>{item.title}</span>
          <span style={{...mutedStyle,display:'block',margin:'2px 0 0',fontSize:13}}>{[formatDay(item.item_date!), formatTimes(item)].filter(Boolean).join(', ')}</span>
        </a>
      ))}
      <p style={{...mutedStyle,fontSize:13,marginTop:10}}>Later changes to the plan won&apos;t update your calendar.</p>
      <button type="button" style={linkBtnStyle} onClick={onClose}>Close</button>
    </section>
  )
}

// ── HELPERS ──
function listZones() {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const all = 'supportedValuesOf' in Intl ? Intl.supportedValuesOf('timeZone') : []
  return { here, all: all.includes(here) ? all : [here, ...all] }
}
