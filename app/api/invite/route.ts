import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { adminClient, getCaller, isTripMember } from '@/lib/serverSupabase'

// Names are typed by users, so they can't go into the email as raw HTML.
const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

export async function POST(req: NextRequest) {
  const { to, tripId } = await req.json()

  if (!to || !tripId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  try {
    const admin = adminClient()
    const user = await getCaller(admin, req)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!(await isTripMember(admin, tripId, user.id))) {
      return NextResponse.json({ error: 'Not a member of this trip' }, { status: 403 })
    }

    const { data: invite, error } = await admin
      .from('invites')
      .insert({ trip_id: tripId, invited_by: user.id, email: to })
      .select('token, trips(name, destination), profiles(name)')
      .returns<{ token: string; trips: { name: string; destination: string }; profiles: { name: string | null } }[]>()
      .single()
    if (error) throw error

    const inviterName = invite.profiles.name || 'A friend'
    const tripName = invite.trips.name
    const destination = invite.trips.destination
    const joinUrl = `${process.env.NEXT_PUBLIC_APP_URL}/join?token=${invite.token}`

    const resend = new Resend(process.env.RESEND_API_KEY)
    await resend.emails.send({
      from: 'GoTogether <invites@yourdomain.com>',
      to,
      subject: `${inviterName} invited you to ${tripName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
          <h1 style="font-size: 28px; margin-bottom: 4px;">Go<em style="color:#1a9e7a;">Together</em></h1>
          <p style="color: #666; margin-bottom: 32px;">Plan trips together, without the chaos.</p>

          <h2 style="font-size: 20px; margin-bottom: 8px;">You're invited!</h2>
          <p style="color: #444; line-height: 1.6;">
            <strong>${escapeHtml(inviterName)}</strong> has invited you to join their trip to
            <strong>${escapeHtml(destination)}</strong> on GoTogether.
          </p>

          <a href="${joinUrl}"
            style="display:inline-block; margin-top:24px; padding:14px 28px;
            background:#1a9e7a; color:#fff; border-radius:10px;
            text-decoration:none; font-weight:600; font-size:15px;">
            Join the Trip
          </a>

          <p style="margin-top: 32px; font-size: 12px; color: #999;">
            If you don't have GoTogether yet, you'll be prompted to create a free account first.
            The invite link expires in 7 days.
          </p>
        </div>
      `,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Resend error:', err)
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
  }
}
