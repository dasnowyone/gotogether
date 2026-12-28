import type { TextStyle, ViewStyle } from 'react-native'

// ── SHARED STYLES ──
export const color = {
  brand: '#1a9e7a', brandText: '#14785c', page: '#eef8f5', line: '#e0ece8', text: '#1c2b27',
  muted: '#666', error: '#c83232', warning: '#9a5b00', highlight: '#fffbe8',
}
export const cardStyle: ViewStyle = {
  backgroundColor: '#fff', borderRadius: 16, padding: 18, marginBottom: 12,
  shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
}
export const rowStyle: ViewStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }
export const textStyle: TextStyle = { fontSize: 16, color: color.text }
export const boldStyle: TextStyle = { ...textStyle, fontWeight: '600' }
export const mutedStyle: TextStyle = { fontSize: 14, color: color.muted, marginTop: 4 }
export const labelStyle: TextStyle = { fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 6 }
export const inputStyle: TextStyle = {
  borderWidth: 1, borderColor: '#d5dedb', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
  fontSize: 16, color: color.text, backgroundColor: '#fff', minHeight: 48,
}
