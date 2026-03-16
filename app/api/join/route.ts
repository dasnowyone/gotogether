import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.redirect('/login')

  const { data: invite } = await supabase
    .from('invites')
    .select('*, trips(*)')
    .eq('token', token)
    .single()

  if (!invite || invite.accepted) {
    return NextResponse.redirect('/?error=invalid_invite')
  }

  // Redirect to login/signup with token in URL so we can complete join after auth
  return NextResponse.redirect(`/signup?invite=${token}&trip=${invite.trips.name}&dest=${invite.trips.destination}`)
}
