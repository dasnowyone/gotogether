'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { postAsUser } from '@/lib/api'
import { btnStyle, cardStyle, columnStyle, errorStyle, mutedStyle, pageStyle } from '@/lib/styles'

// ── TYPES ──
type Preview = { tripName: string; destination: string; inviterName: string | null }

// ── SCREEN ──
export default function JoinPage({ searchParams }: { searchParams: { token?: string } }) {
  const router = useRouter()
  const token = searchParams.token ?? ''
  const [preview, setPreview]   = useState<Preview | null>(null)
  const [status, setStatus]     = useState<'loading' | 'ready' | 'invalid' | 'error'>('loading')
  const [signedIn, setSignedIn] = useState(false)
  const [joining, setJoining]   = useState(false)
  const [error, setError]       = useState('')

  // ── DATA ──
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [res, session] = await Promise.all([
          fetch(`/api/invite-link?token=${encodeURIComponent(token)}`),
          supabase.auth.getSession(),
        ])
        if (!active) return
        if (res.status === 404) { setStatus('invalid'); return }
        if (!res.ok) { setStatus('error'); return }
        const body = await res.json()
        if (!active) return
        setPreview(body)
        setSignedIn(!!session.data.session)
        setStatus('ready')
      } catch {
        if (active) setStatus('error')
      }
    }
    load()
    return () => { active = false }
  }, [token])

  const handleJoin = async () => {
    setJoining(true); setError('')
    try {
      const res = await postAsUser('/api/join', { token })
      if (res.status === 404) { setStatus('invalid'); return }
      if (res.status === 401) { setSignedIn(false); setJoining(false); return }
      if (!res.ok) throw new Error(`Join failed: ${res.status}`)
      const { tripId } = await res.json()
      router.replace(`/trips/${tripId}`)
    } catch (err) {
      console.error(err)
      setError('You couldn\'t be added to the trip. Please try again.')
      setJoining(false)
    }
  }

  const next = `?next=${encodeURIComponent(`/join?token=${token}`)}`

  return (
    <main style={pageStyle}>
      <div style={{...columnStyle,maxWidth:420}}>
        <div style={{fontFamily:'Georgia,serif',fontSize:24,marginBottom:20}}>Go<em style={{color:'#1a9e7a'}}>Together</em></div>
        <div style={cardStyle}>
          {status === 'loading' && <p style={mutedStyle}>Loading...</p>}
          {status === 'error' && <p role="alert" style={errorStyle}>This invite couldn&apos;t be loaded. Refresh the page to try again.</p>}
          {status === 'invalid' && (
            <>
              <strong>This invite link doesn&apos;t work</strong>
              <p style={mutedStyle}>It may have expired. Ask the person who sent it for a new one.</p>
            </>
          )}
          {status === 'ready' && preview && (
            <>
              <p style={{...mutedStyle,marginTop:0}}>{preview.inviterName || 'Someone'} invited you to</p>
              <h1 style={{fontSize:24,margin:'6px 0 0'}}>{preview.tripName}</h1>
              <p style={{...mutedStyle,marginBottom:20}}>{preview.destination}</p>
              {error && <p role="alert" style={errorStyle}>{error}</p>}
              {signedIn
                ? <button style={btnStyle} onClick={handleJoin} disabled={joining}>{joining ? 'Joining...' : 'Join trip'}</button>
                : (
                  <div style={{display:'flex',alignItems:'center',gap:20}}>
                    <Link href={`/signup${next}`} style={{...btnStyle,textDecoration:'none'}}>Create account</Link>
                    <Link href={`/login${next}`} style={{color:'#1a9e7a',fontSize:14,fontWeight:600}}>Sign in</Link>
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}
