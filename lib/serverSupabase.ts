import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Server-only helpers. The admin client bypasses the access rules, so every
// route that uses it must check who is calling first.

const INVITE_DAYS = 7

// ── CLIENT ──
export function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, options) => fetch(url, { ...options, cache: 'no-store' }) },
  })
}

// ── CHECKS ──
export async function getCaller(admin: SupabaseClient, req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  const { data } = await admin.auth.getUser(token)
  return data.user
}

export async function isTripMember(admin: SupabaseClient, tripId: string, userId: string) {
  const { data } = await admin
    .from('trip_members')
    .select('id')
    .eq('trip_id', tripId)
    .eq('user_id', userId)
    .maybeSingle()
  return !!data
}

// Reminder jobs identify themselves with CRON_SECRET. If it isn't set, nobody gets in.
export function isCronCall(req: Request) {
  const secret = process.env.CRON_SECRET
  return !!secret && req.headers.get('authorization') === `Bearer ${secret}`
}

export function cronHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CRON_SECRET}` }
}

// ── INVITES ──
type Invite = {
  id: string; trip_id: string; email: string | null; accepted: boolean; created_at: string
  trips: { name: string; destination: string } | null
  profiles: { name: string | null } | null
}

// Returns the invite, or null if it doesn't exist, was already used, or is older than 7 days.
export async function findValidInvite(admin: SupabaseClient, token: unknown) {
  if (typeof token !== 'string' || !token) return null
  const oldest = new Date(Date.now() - INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await admin
    .from('invites')
    .select('id, trip_id, email, accepted, created_at, trips(name, destination), profiles(name)')
    .eq('token', token)
    .eq('accepted', false)
    .gt('created_at', oldest)
    .returns<Invite[]>()
    .maybeSingle()
  if (error) throw error
  return data as Invite | null
}
