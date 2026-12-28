'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { ensureProfile, nextPath } from '@/lib/afterAuth'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [query, setQuery]       = useState('') // keeps an invite link across login and signup

  useEffect(() => setQuery(window.location.search), [])

  // Already signed in, including just after confirming an email: skip the form.
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return
      await ensureProfile(data.session.user)
      router.replace(nextPath())
    })
  }, [router])

  const handleLogin = async () => {
    setLoading(true); setError('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false); return }
    await ensureProfile(data.user)
    router.push(nextPath())
  }

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#eef8f5',padding:24}}>
      <div style={{background:'#fff',borderRadius:20,padding:32,width:'100%',maxWidth:400,boxShadow:'0 4px 24px rgba(0,0,0,0.08)'}}>
        <h1 style={{fontFamily:'Georgia,serif',fontSize:32,marginBottom:4}}>Go<em style={{color:'#1a9e7a'}}>Together</em></h1>
        <p style={{color:'#666',marginBottom:32,fontSize:14}}>Welcome back</p>
        <input
          style={inputStyle}
          placeholder="Email"
          type="email"
          value={email}
          onChange={e=>setEmail(e.target.value)}
        />
        <input
          style={inputStyle}
          placeholder="Password"
          type="password"
          value={password}
          onChange={e=>setPassword(e.target.value)}
          onKeyDown={e=>e.key==='Enter'&&handleLogin()}
        />
        {error && <p style={{color:'#c83232',fontSize:12,marginBottom:12}}>{error}</p>}
        <button style={btnStyle} onClick={handleLogin} disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
        <p style={{textAlign:'center',fontSize:13,marginTop:16,color:'#666'}}>
          No account?{' '}
          <a href={`/signup${query}`} style={{color:'#1a9e7a',fontWeight:600}}>Sign up</a>
        </p>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width:'100%', padding:'12px 14px', borderRadius:10, border:'1px solid #ddd',
  fontSize:14, marginBottom:12, outline:'none', boxSizing:'border-box'
}
const btnStyle: React.CSSProperties = {
  width:'100%', padding:14, borderRadius:10, background:'#1a9e7a',
  color:'#fff', border:'none', fontSize:13, fontWeight:600,
  letterSpacing:1, textTransform:'uppercase', cursor:'pointer'
}
