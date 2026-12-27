import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

// ── AFTER LOGIN OR SIGNUP ──
// Someone who came from an invite goes back to it. Anything else goes to the trips list.
export function nextPath() {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return next.startsWith('/join?token=') ? next : '/trips'
}

// Makes sure the user has a profile with the name they signed up with.
export async function ensureProfile(user: User) {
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
