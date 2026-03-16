'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSignup = async () => {
    setLoading(true); setError('')
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) { setError(error.message); setLoading(false); return }
    if (data.user) {
      await supabase.from('profiles').insert({
        id: data.user.id,
        name,
        email,
        persona: 'The Explorer',
        vibes: [],
      })
    }
    router.push('/trips')
  }

  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#eef8f5', padding:'24px' }}>
      <div style={{ width:'100%', maxWidth:400, background:'#fff', borderRadius:24, padding:'32px', boxShadow:'0 4px 24px rgba(14,46,40,0.08)' }}>
        <div style={{ fontFamily:'Georgia,serif', fontSize:32, fontWeight:600, marginBottom:8 }}>
          Go<em style={{color:'#1a9e7a'}}>Together</em>
        </div>
        <div style={{ fontSize:14, color:'#6b8f85', marginBottom:28 }}>Create your account</div>
        {error && <div style={{ background:'#fee', border:'1px solid #fcc', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#c00', marginBottom:16 }}>{error}</div>}
        <input
          style={{ width:'100%', padding:'12px 14px', borderRadius:10, border:'1px solid #d9f0ea', fontSize:14, marginBottom:12, boxSizing:'border-box', outline:'none' }}
          placeholder="Your name" value={name} onChange={e=>setName(e.target.value)}
        />
        <input
          style={{ width:'100%', padding:'12px 14px', borderRadius:10, border:'1px solid #d9f0ea', fontSize:14, marginBottom:12, boxSizing:'border-box', outline:'none' }}
          placeholder="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)}
        />
        <input
          style={{ width:'100%', padding:'12px 14px', borderRadius:10, border:'1px solid #d9f0ea', fontSize:14, marginBottom:20, boxSizing:'border-box', outline:'none' }}
          placeholder="Password (min 6 characters)" type="password" value={password} onChange={e=>setPassword(e.target.value)}
          onKeyDown={e=>e.key==='Enter'&&handleSignup()}
        />
        <button
          onClick={handleSignup} disabled={loading}
          style={{ width:'100%', padding:'14px', borderRadius:12, background:'#1a9e7a', color:'#fff', border:'none', fontSize:13, fontWeight:600, letterSpacing:1.5, textTransform:'uppercase', cursor:'pointer', opacity:loading?0.7:1 }}
        >{loading ? 'Creating account...' : 'Create Account'}</button>
        <div style={{ textAlign:'center', marginTop:20, fontSize:13, color:'#6b8f85' }}>
          Already have an account?{' '}
          <a href="/login" style={{ color:'#1a9e7a', fontWeight:600 }}>Sign in</a>
        </div>
      </div>
    </div>
  )
}
