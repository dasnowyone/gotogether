import { NextRequest, NextResponse } from 'next/server'
import { adminClient, findValidInvite, getCaller, isTripMember } from '@/lib/serverSupabase'

// ── PREVIEW ──
// What the join page shows before someone accepts.
export async function GET(req: NextRequest) {
  try {
    const invite = await findValidInvite(adminClient(), req.nextUrl.searchParams.get('token'))
    if (!invite) return NextResponse.json({ error: 'Invalid invite' }, { status: 404 })
    return NextResponse.json({
      tripName: invite.trips?.name,
      destination: invite.trips?.destination,
      inviterName: invite.profiles?.name ?? null,
    })
  } catch (err) {
    console.error('Invite preview error:', err)
    return NextResponse.json({ error: 'Could not load invite' }, { status: 500 })
  }
}

// ── CREATE ──
// Any trip member can create a link. It works for several people until it expires.
export async function POST(req: NextRequest) {
  try {
    const admin = adminClient()
    const user = await getCaller(admin, req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { tripId } = await req.json()
    if (!tripId || !(await isTripMember(admin, tripId, user.id))) {
      return NextResponse.json({ error: 'Not a member of this trip' }, { status: 403 })
    }

    const { data, error } = await admin
      .from('invites')
      .insert({ trip_id: tripId, invited_by: user.id })
      .select('token')
      .single()
    if (error) throw error
    return NextResponse.json({ token: data.token })
  } catch (err) {
    console.error('Invite link error:', err)
    return NextResponse.json({ error: 'Could not create invite' }, { status: 500 })
  }
}
