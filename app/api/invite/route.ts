import { Resend } from 'resend'
import { NextRequest, NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  const { to, inviterName, tripName, destination, joinUrl } = await req.json()

  try {
    await resend.emails.send({
      from: 'GoTogether <invites@yourdomain.com>',
      to,
      subject: `${inviterName} invited you to ${tripName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
          <h1 style="font-size: 28px; margin-bottom: 4px;">Go<em style="color:#1a9e7a;">Together</em></h1>
          <p style="color: #666; margin-bottom: 32px;">Group travel, made easy.</p>
          <h2 style="font-size: 20px;">${inviterName} invited you to join a trip</h2>
          <div style="background: #eef8f5; border-radius: 12px; padding: 20px; margin: 20px 0;">
            <div style="font-size: 18px; font-weight: 600;">${tripName}</div>
            <div style="color: #1a9e7a; margin-top: 4px;">${destination}</div>
          </div>
          <a href="${joinUrl}" style="display:inline-block; background:#1a9e7a; color:#fff; padding: 14px 28px; border-radius: 10px; text-decoration:none; font-weight:600; margin-top: 8px;">
            Join the Trip
          </a>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">
            If you don't have GoTogether yet, this link will take you to sign up first — then drop you straight into the trip.
          </p>
        </div>
      `,
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Resend error:', err)
    return NextResponse.json({ error: 'Failed to send invite' }, { status: 500 })
  }
}
