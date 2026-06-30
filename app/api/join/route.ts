import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  if (!token) return NextResponse.redirect('/?error=invalid_token')

  const { data: invite } = await supabase
    .from('invites')
    .select('*, trips(name, destination)')
    .eq('token', token)
    .single()

  if (!invite || invite.accepted) {
    return NextResponse.redirect('/?error=invalid_invite')
  }

  // Redirect to signup/login with token in URL
  // After auth, the app will use the token to add them to the trip
  return NextResponse.redirect(`/join?token=${token}&trip=${invite.trip_id}`)
}
