import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

// ── SESSION ──
// undefined while checking, null when signed out.
const SessionContext = createContext<Session | null | undefined>(undefined)
export const useSession = () => useContext(SessionContext)

// For screens that only show when signed in.
export function useUserId() {
  return useSession()?.user.id ?? ''
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const user = session?.user
  useEffect(() => { if (user) ensureProfile(user) }, [user?.id])

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}

// ── HELPERS ──
// Makes sure the user has a profile with the name they signed up with.
async function ensureProfile(user: User) {
  const name = (user.user_metadata?.name as string | undefined) || null
  const { data, error } = await supabase.from('profiles').select('name').eq('id', user.id).maybeSingle()
  if (error) { console.error('Profile error:', error); return }
  const result = !data
    ? await supabase.from('profiles').insert({ id: user.id, email: user.email, name })
    : !data.name && name
      ? await supabase.from('profiles').update({ name }).eq('id', user.id)
      : null
  if (result?.error) console.error('Profile error:', result.error)
}
