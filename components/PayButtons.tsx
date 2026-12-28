'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { PAY_SERVICES, type PayNames } from '@/lib/payLinks'
import { mutedStyle } from '@/lib/styles'

// ── COMPONENTS ──
// Buttons for the services the other person has added. Shows nothing if they haven't added any.
export default function PayButtons({ to, cents, currency }: { to: string; cents: number; currency: string }) {
  const [names, setNames] = useState<PayNames | null>(null)

  useEffect(() => {
    let active = true
    supabase.from('profiles').select('venmo, cashapp, paypal').eq('id', to).maybeSingle<PayNames>()
      .then(({ data }) => { if (active) setNames(data) })
    return () => { active = false }
  }, [to])

  const services = PAY_SERVICES.filter(s => names?.[s.key] && s.currencies.includes(currency))
  if (!names || !services.length) return null

  return (
    <div style={{marginTop:10}}>
      <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
        {services.map(s => (
          <a key={s.key} href={s.link(names[s.key]!, cents, currency)} target="_blank" rel="noreferrer"
            style={{border:'1px solid #1a9e7a',borderRadius:10,padding:'9px 14px',color:'#14785c',fontSize:14,fontWeight:600,textDecoration:'none'}}>
            Pay with {s.label}
          </a>
        ))}
      </div>
      <p style={{...mutedStyle,fontSize:12,marginTop:6}}>After you pay, come back and tap Mark as paid.</p>
    </div>
  )
}
