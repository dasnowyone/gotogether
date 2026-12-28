'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { ensureProfile, nextPath } from '@/lib/afterAuth'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName]         = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [notice, setNotice]     = useState('')
  const [query, setQuery]       = useState('') // keeps an invite link across login and signup

  useEffect(() => setQuery(window.location.search), [])

  const handleSignup = async () => {
    if (!name.trim()) { setError('Add your name so your group knows who you are.'); return }
    setLoading(true); setError('')
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name.trim() }, emailRedirectTo: `${window.location.origin}/login${window.location.search}` },
    })
    if (error) { setError(error.message); setLoading(false); return }
    if (!data.session) {
      // Supabase is set to confirm emails first. The profile is finished at first sign-in.
      setNotice('Check your email to confirm your account, then come back here and sign in.')
      setLoading(false)
      return
    }
    await ensureProfile(data.session.user)
    router.push(nextPath())
  }

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#eef8f5',padding:24}}>
      <div style={{background:'#fff',borderRadius:20,padding:32,width:'100%',maxWidth:400,boxShadow:'0 4px 24px rgba(0,0,0,0.08)'}}>
        <h1 style={{fontFamily:'Georgia,serif',fontSize:32,marginBottom:4}}>Go<em style={{color:'#1a9e7a'}}>Together</em></h1>
        <p style={{color:'#666',marginBottom:32,fontSize:14}}>Create your account</p>
        <input
          style={inputStyle}
          placeholder="Your name"
          value={name}
          onChange={e=>setName(e.target.value)}
        />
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
          onKeyDown={e=>e.key==='Enter'&&handleSignup()}
        />
        {error && <p style={{color:'#c83232',fontSize:12,marginBottom:12}}>{error}</p>}
        {notice && <p role="status" style={{color:'#14785c',fontSize:14,marginBottom:12}}>{notice}</p>}
        <button style={btnStyle} onClick={handleSignup} disabled={loading}>
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
        <p style={{textAlign:'center',fontSize:13,marginTop:16,color:'#666'}}>
          Already have an account?{' '}
          <a href={`/login${query}`} style={{color:'#1a9e7a',fontWeight:600}}>Sign in</a>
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
