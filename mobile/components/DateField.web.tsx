import { Text, View } from 'react-native'
import { labelStyle } from '@/lib/styles'

// Only for testing in a browser. Phones use DateField.tsx.
export default function DateField({ label, mode, value, onChange }: { label: string; mode: 'date' | 'time'; value: string; onChange: (value: string) => void; from?: string; onOpen?: (open: boolean) => void }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={labelStyle}>{label}</Text>
      <input aria-label={label} type={mode} value={value} onChange={e => onChange(e.target.value)} style={{ fontSize: 16, padding: 12, borderRadius: 10, border: '1px solid #d5dedb' }} />
    </View>
  )
}
