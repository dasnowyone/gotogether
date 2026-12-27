'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

// ── AUTH ──
// Returns the signed-in user, or null while checking. Sends signed-out visitors to /login.
export function useUser() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (data.session) setUser(data.session.user)
      else router.replace('/login')
    })
    return () => { active = false }
  }, [router])

  return user
}
