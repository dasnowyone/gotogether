import { useEffect, useState } from 'react'
import { Linking, View } from 'react-native'
import { Button, ErrorText, Muted } from '@/components/ui'
import { PAY_SERVICES, type PayNames } from '@/lib/payLinks'
import { supabase } from '@/lib/supabase'

// ── COMPONENTS ──
// Buttons for the services the other person has added. Shows nothing if they haven't added any.
export default function PayButtons({ to, cents, currency }: { to: string; cents: number; currency: string }) {
  const [names, setNames] = useState<PayNames | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase.from('profiles').select('venmo, cashapp, paypal').eq('id', to).maybeSingle<PayNames>().then(({ data }) => { if (active) setNames(data) })
    return () => { active = false }
  }, [to])

  const services = PAY_SERVICES.filter(s => names?.[s.key] && s.currencies.includes(currency))
  if (!names || !services.length) return null

  return (
    <View style={{ marginTop: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {services.map(s => (
          <Button key={s.key} title={`Pay with ${s.label}`} outline small
            onPress={() => { setError(''); Linking.openURL(s.link(names[s.key]!, cents, currency)).catch(() => setError(`${s.label} couldn't be opened.`)) }} />
        ))}
      </View>
      <Muted small>After you pay, come back and tap Mark as paid.</Muted>
      <ErrorText>{error}</ErrorText>
    </View>
  )
}
