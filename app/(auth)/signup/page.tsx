'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName]         = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const handleSignup = async () => {
    setLoading(true); setError('')
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) { setError(error.message); setLoading(false); return }
    if (data.user) {
      // Profile row is auto-created by a DB trigger on signup.
      // Here we just add the name the user typed in the form.
      await supabase.from('profiles').update({ name }).eq('id', data.user.id)
    }
    router.push('/trips')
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
        <button style={btnStyle} onClick={handleSignup} disabled={loading}>
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
        <p style={{textAlign:'center',fontSize:13,marginTop:16,color:'#666'}}>
          Already have an account?{' '}
          <a href="/login" style={{color:'#1a9e7a',fontWeight:600}}>Sign in</a>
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
