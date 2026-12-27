import { NextRequest, NextResponse } from 'next/server'
import { adminClient, findValidInvite, getCaller } from '@/lib/serverSupabase'

// ── LINK ──
// Older-style links land here. The join page checks the token.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? ''
  return new NextResponse(null, {
    status: 307,
    headers: { Location: `/join?token=${encodeURIComponent(token)}` },
  })
}

// ── ACCEPT ──
export async function POST(req: NextRequest) {
  try {
    const admin = adminClient()
    const user = await getCaller(admin, req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { token } = await req.json()
    const invite = await findValidInvite(admin, token)
    if (!invite) return NextResponse.json({ error: 'Invalid invite' }, { status: 404 })

    const { error } = await admin
      .from('trip_members')
      .upsert({ trip_id: invite.trip_id, user_id: user.id }, { onConflict: 'trip_id,user_id', ignoreDuplicates: true })
    if (error) throw error

    // Emailed invites are for one person. Copied links keep working until they expire.
    if (invite.email) await admin.from('invites').update({ accepted: true }).eq('id', invite.id)

    return NextResponse.json({ tripId: invite.trip_id })
  } catch (err) {
    console.error('Join error:', err)
    return NextResponse.json({ error: 'Could not join trip' }, { status: 500 })
  }
}
