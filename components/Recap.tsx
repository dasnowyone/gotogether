'use client'
import { useState } from 'react'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── COMPONENTS ──
// A summary of the trip to send as a message. `makeText` writes it when it's opened, and it can be edited before sharing.
export default function Recap({ makeText }: { makeText: () => string }) {
  const [text, setText]     = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError]   = useState('')

  if (text === null) {
    return <button style={{...btnStyle,margin:'8px 0 0'}} onClick={() => setText(makeText())}>Trip recap</button>
  }

  const share = async () => {
    setError('')
    try {
      await navigator.share({ text })
    } catch (err) {
      // Closing the share menu isn't a problem.
      if ((err as Error).name !== 'AbortError') setError('Sharing didn\'t work. Copy the text instead.')
    }
  }

  const copy = async () => {
    setError('')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setError('Copying didn\'t work. Select the text and copy it yourself.')
    }
  }

  const canShare = 'share' in navigator
  return (
    <section style={{...cardStyle,marginTop:20}}>
      <label style={labelStyle}>Trip recap
        <textarea style={{...inputStyle,resize:'vertical'}} rows={Math.min(text.split('\n').length + 2, 18)} value={text}
          onChange={e => { setText(e.target.value); setCopied(false) }} />
      </label>
      <p style={{...mutedStyle,margin:'-4px 0 14px'}}>You can edit this before you send it. It doesn&apos;t say who paid or who owes whom.</p>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        {canShare && <button style={btnStyle} onClick={share}>Share</button>}
        <button style={canShare ? linkBtnStyle : btnStyle} onClick={copy}>{copied ? 'Copied' : 'Copy text'}</button>
        <button style={linkBtnStyle} onClick={() => { setText(null); setCopied(false); setError('') }}>Close</button>
      </div>
    </section>
  )
}
