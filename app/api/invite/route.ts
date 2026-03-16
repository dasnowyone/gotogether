import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  const { to, inviterName, tripName, destination, joinUrl, tripId, name } = await req.json()

  try {
    // Store invite record in DB
    const { data: invite, error } = await supabase
      .from('invites')
      .insert({ trip_id: tripId, email: to, name, invited_by: null })
      .select()
      .single()

    if (error) throw error

    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/join/${invite.token}`

    // Send email via Resend
    await resend.emails.send({
      from: 'GoTogether <invites@yourdomain.com>',
      to,
      subject: `${inviterName} invited you to ${tripName}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;">
          <h1 style="font-size:28px;font-weight:700;color:#0e2e28;margin-bottom:8px;">
            Go<em style="color:#1a9e7a;">Together</em>
          </h1>
          <p style="font-size:16px;color:#333;margin-bottom:24px;">
            <strong>${inviterName}</strong> invited you to join their trip to 
            <strong>${destination}</strong>.
          </p>
          <a href="${inviteUrl}" 
             style="display:inline-block;background:#1a9e7a;color:#fff;padding:14px 28px;
                    border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;">
            Join the Trip
          </a>
          <p style="font-size:12px;color:#999;margin-top:24px;">
            If you don't have the app yet, you'll be prompted to create a free account first.
          </p>
        </div>
      `,
    })

    return NextResponse.json({ success: true, token: invite.token })
  } catch (err) {
    console.error('Invite error:', err)
    return NextResponse.json({ error: 'Failed to send invite' }, { status: 500 })
  }
}
