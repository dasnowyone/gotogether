'use client'
import { useState } from 'react'
import { postAsUser } from '@/lib/api'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, mutedStyle } from '@/lib/styles'

// ── COMPONENTS ──
export default function InvitePeople({ tripId }: { tripId: string }) {
  const [link, setLink]       = useState('')
  const [copied, setCopied]   = useState(false)
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  const createLink = async () => {
    setLoading(true); setError('')
    try {
      const res = await postAsUser('/api/invite-link', { tripId })
      if (!res.ok) throw new Error(`Invite link failed: ${res.status}`)
      const { token } = await res.json()
      setLink(`${window.location.origin}/join?token=${token}`)
    } catch (err) {
      console.error(err)
      setError('The invite link couldn\'t be created. Please try again.')
    }
    setLoading(false)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError('Copying didn\'t work. Select the link and copy it yourself.')
    }
  }

  return (
    <div style={cardStyle}>
      {!link && <button style={btnStyle} onClick={createLink} disabled={loading}>{loading ? 'Creating link...' : 'Invite people'}</button>}
      {link && (
        <>
          <label style={labelStyle}>Invite link
            <input style={inputStyle} value={link} readOnly onFocus={e => e.target.select()} />
          </label>
          <button style={btnStyle} onClick={copyLink}>{copied ? 'Copied' : 'Copy link'}</button>
          <p style={{...mutedStyle,marginTop:12}}>Anyone with this link can join the trip for the next 7 days.</p>
        </>
      )}
      {error && <p role="alert" style={{...errorStyle,margin:'12px 0 0'}}>{error}</p>}
    </div>
  )
}
