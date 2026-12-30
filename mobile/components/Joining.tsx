import { Text, View } from 'react-native'
import { Check, Muted } from '@/components/ui'
import { labelStyle } from '@/lib/styles'
import { useTrip } from '@/lib/trip'

// ── WHO'S JOINING ──
export default function Joining({ label, going, onChange, hasCosts }: { label: string; going: string[]; onChange: (ids: string[]) => void; hasCosts: boolean }) {
  const { people } = useTrip()
  if (people.length < 2) return null
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={labelStyle}>{label}</Text>
      {people.map(p => (
        <Check key={p.id} label={p.name} checked={going.includes(p.id)} onChange={on => onChange(on ? [...going, p.id] : going.filter(id => id !== p.id))} />
      ))}
      {hasCosts && <Muted small>Costs you already added won&apos;t change. Edit them under Expenses.</Muted>}
    </View>
  )
}
