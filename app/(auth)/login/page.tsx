'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    setLoading(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false); return }
    router.push('/trips')
  }

  return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#eef8f5',padding:'24px'}}>
      <div style={{background:'#fff',borderRadius:20,padding:'32px 28px',width:'100%',maxWidth:400,boxShadow:'0 4px 24px rgba(14,46,40,0.08)'}}>
        <div style={{fontFamily:'Georgia,serif',fontSize:32,fontWeight:600,marginBottom:6}}>
          Go<em style={{color:'#1a9e7a'}}>Together</em>
        </div>
        <div style={{fontSize:13,color:'#666',marginBottom:28}}>Sign in to your account</div>
        {error && <div style={{background:'#fff0f0',border:'1px solid #fcc',borderRadius:8,padding:'10px 12px',fontSize:13,color:'#c00',marginBottom:16}}>{error}</div>}
        <label style={{fontSize:11,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#999',display:'block',marginBottom:6}}>Email</label>
        <input
          type="email" value={email} onChange={e=>setEmail(e.target.value)}
          style={{width:'100%',padding:'11px 13px',border:'1px solid #ddd',borderRadius:10,fontSize:14,marginBottom:14,boxSizing:'border-box'}}
          placeholder="you@email.com"
        />
        <label style={{fontSize:11,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#999',display:'block',marginBottom:6}}>Password</label>
        <input
          type="password" value={password} onChange={e=>setPassword(e.target.value)}
          onKeyDown={e=>e.key==='Enter'&&handleLogin()}
          style={{width:'100%',padding:'11px 13px',border:'1px solid #ddd',borderRadius:10,fontSize:14,marginBottom:20,boxSizing:'border-box'}}
          placeholder="••••••••"
        />
        <button
          onClick={handleLogin} disabled={loading}
          style={{width:'100%',padding:14,background:'#1a9e7a',color:'#fff',border:'none',borderRadius:10,fontSize:13,fontWeight:600,cursor:'pointer',letterSpacing:1,textTransform:'uppercase'}}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
        <div style={{textAlign:'center',marginTop:16,fontSize:13,color:'#666'}}>
          No account?{' '}
          <a href="/signup" style={{color:'#1a9e7a',fontWeight:600}}>Sign up free</a>
        </div>
      </div>
    </div>
  )
}
