import type { CSSProperties } from 'react'

// ── SHARED STYLES ──
export const pageStyle: CSSProperties = {
  minHeight:'100vh', background:'#eef8f5', padding:'24px 16px', boxSizing:'border-box'
}
export const columnStyle: CSSProperties = { maxWidth:600, margin:'0 auto' }
export const cardStyle: CSSProperties = {
  background:'#fff', borderRadius:16, padding:20, marginBottom:12,
  boxShadow:'0 2px 12px rgba(0,0,0,0.06)', overflowWrap:'anywhere'
}
export const inputStyle: CSSProperties = {
  display:'block', width:'100%', padding:'12px 14px', borderRadius:10, border:'1px solid #ddd',
  fontSize:16, fontFamily:'inherit', marginTop:6, marginBottom:14, boxSizing:'border-box'
}
export const labelStyle: CSSProperties = { display:'block', fontSize:13, fontWeight:600, color:'#444' }
export const btnStyle: CSSProperties = {
  padding:'12px 18px', borderRadius:10, background:'#1a9e7a', color:'#fff',
  border:'none', fontSize:14, fontWeight:600, cursor:'pointer'
}
export const linkBtnStyle: CSSProperties = {
  background:'none', border:'none', padding:'8px 0', color:'#1a9e7a',
  fontSize:14, fontWeight:600, cursor:'pointer'
}
export const mutedStyle: CSSProperties = { color:'#666', fontSize:14, margin:'4px 0 0' }
export const errorStyle: CSSProperties = { color:'#c83232', fontSize:14, margin:'0 0 12px' }
