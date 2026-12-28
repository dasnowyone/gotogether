'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import CurrencySelect from '@/components/CurrencySelect'
import DateFields from '@/components/DateFields'
import UpdatesLink from '@/components/UpdatesLink'
import { useUser } from '@/lib/useUser'
import { checkDates, formatRange } from '@/lib/dates'
import { DEFAULT_CURRENCY, TRIP_CURRENCIES } from '@/lib/currency'
import {
  pageStyle, columnStyle, cardStyle, inputStyle, labelStyle, btnStyle, linkBtnStyle, mutedStyle, errorStyle,
} from '@/lib/styles'

// ── TYPES ──
type Trip = { id: string; name: string; destination: string; dates: string | null }

// ── SCREEN ──
export default function TripsPage() {
  const user = useUser()
  const [trips, setTrips]         = useState<Trip[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [showForm, setShowForm]   = useState(false)

  // ── DATA ──
  useEffect(() => {
    if (!user) return
    let active = true
    supabase
      .from('trips')
      .select('id, name, destination, dates')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        if (error) { console.error('Trips error:', error); setLoadError(true); return }
        setTrips(data)
      })
    return () => { active = false }
  }, [user])

  return (
    <main style={pageStyle}>
      <div style={columnStyle}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <div style={{fontFamily:'Georgia,serif',fontSize:24}}>Go<em style={{color:'#1a9e7a'}}>Together</em></div>
          <div style={{display:'flex',alignItems:'center',gap:20}}>
            {user && <UpdatesLink />}
            <Link href="/profile" style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none'}}>Profile</Link>
          </div>
        </div>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',margin:'20px 0 16px'}}>
          <h1 style={{fontSize:24,margin:0}}>Your trips</h1>
          {user && !showForm && <button style={btnStyle} onClick={() => setShowForm(true)}>New trip</button>}
        </div>

        {user && showForm && <NewTripForm userId={user.id} onCancel={() => setShowForm(false)} />}

        {loadError && <p role="alert" style={errorStyle}>Your trips couldn&apos;t be loaded. Refresh the page to try again.</p>}
        {!trips && !loadError && <p style={mutedStyle}>Loading...</p>}
        {trips?.length === 0 && !showForm && (
          <div style={cardStyle}>
            <strong>No trips yet</strong>
            <p style={mutedStyle}>Create one to start planning.</p>
          </div>
        )}
        {trips?.map(trip => (
          <Link key={trip.id} href={`/trips/${trip.id}`} style={{...cardStyle,display:'block',color:'inherit',textDecoration:'none'}}>
            <strong style={{fontSize:17}}>{trip.name}</strong>
            <p style={mutedStyle}>{trip.destination} · {trip.dates || 'Dates TBD'}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}

// ── COMPONENTS ──
function NewTripForm({ userId, onCancel }: { userId: string; onCancel: () => void }) {
  const router = useRouter()
  const [name, setName]               = useState('')
  const [destination, setDestination] = useState('')
  const [start, setStart]             = useState('')
  const [end, setEnd]                 = useState('')
  const [currency, setCurrency]       = useState(DEFAULT_CURRENCY)
  const [error, setError]             = useState('')
  const [saving, setSaving]           = useState(false)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !destination.trim()) { setError('Add a trip name and a destination.'); return }
    const problem = checkDates(start, end)
    if (problem) { setError(problem); return }
    setSaving(true); setError('')
    // The database adds the creator as the trip's first member.
    const { data, error } = await supabase
      .from('trips')
      .insert({
        name: name.trim(),
        destination: destination.trim(),
        ...(start && { start_date: start, end_date: end, dates: formatRange(start, end) }),
        created_by: userId,
        ...(currency !== DEFAULT_CURRENCY && { currency }),
      })
      .select('id')
      .single()
    if (error) {
      console.error('Create trip error:', error)
      setError('The trip couldn\'t be created. Please try again.')
      setSaving(false)
      return
    }
    router.push(`/trips/${data.id}`)
  }

  return (
    <form style={cardStyle} onSubmit={handleCreate} noValidate>
      <label style={labelStyle}>Trip name
        <input style={inputStyle} value={name} maxLength={80} autoFocus onChange={e => setName(e.target.value)} />
      </label>
      <label style={labelStyle}>Destination
        <input style={inputStyle} value={destination} maxLength={80} onChange={e => setDestination(e.target.value)} />
      </label>
      <DateFields start={start} end={end} onStart={setStart} onEnd={setEnd} />
      <p style={{...mutedStyle,margin:'-6px 0 14px'}}>You can add dates later.</p>
      <CurrencySelect label="Currency" value={currency} options={TRIP_CURRENCIES} onChange={setCurrency} />
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Creating...' : 'Create trip'}</button>
        <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  )
}
