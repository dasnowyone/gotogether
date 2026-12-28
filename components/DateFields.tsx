import { inputStyle, labelStyle } from '@/lib/styles'

// ── COMPONENTS ──
export default function DateFields({ start, end, onStart, onEnd }: {
  start: string; end: string; onStart: (day: string) => void; onEnd: (day: string) => void
}) {
  return (
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
      <label style={labelStyle}>Start date
        <input style={inputStyle} type="date" value={start} onChange={e => onStart(e.target.value)} />
      </label>
      <label style={labelStyle}>End date
        <input style={inputStyle} type="date" value={end} min={start || undefined} onChange={e => onEnd(e.target.value)} />
      </label>
    </div>
  )
}
