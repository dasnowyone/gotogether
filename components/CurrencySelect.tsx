import { CURRENCIES } from '@/lib/currency'
import { inputStyle, labelStyle } from '@/lib/styles'

// ── COMPONENTS ──
export default function CurrencySelect({ label, value, options = CURRENCIES, onChange }: {
  label: string; value: string; options?: typeof CURRENCIES; onChange: (code: string) => void
}) {
  return (
    <label style={labelStyle}>{label}
      <select style={{...inputStyle,background:'#fff'}} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(c => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
      </select>
    </label>
  )
}
