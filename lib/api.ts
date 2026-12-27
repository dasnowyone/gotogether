import { supabase } from '@/lib/supabase'

// ── API ──
// Calls one of our server routes as the signed-in user.
export async function postAsUser(path: string, body: unknown) {
  const { data } = await supabase.auth.getSession()
  return fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
    },
    body: JSON.stringify(body),
  })
}
