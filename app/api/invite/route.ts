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
          <h1 style="font-size: 28px; margin-bottom: 4px;">Go<em style="color: #1a9e7a;">Together</em></h1>
          <p style="color: #666; font-size: 13px; margin-bottom: 32px;">Plan trips together, effortlessly.</p>
          
          <p style="font-size: 16px; color: #1a1a1a; margin-bottom: 8px;">
            <strong>${inviterName}</strong> invited you to join a trip.
          </p>
          
          <div style="background: #eef8f5; border-radius: 16px; padding: 20px 24px; margin: 24px 0;">
            <div style="font-size: 18px; font-weight: 600; color: #0e2e28;">${tripName}</div>
            <div style="font-size: 13px; color: #4a7a6a; margin-top: 4px;">${destination}</div>
          </div>

          <a href="${joinUrl}" style="display: block; background: #1a9e7a; color: white; text-align: center; padding: 16px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 14px; margin: 24px 0;">
            Join the Trip
          </a>

          <p style="font-size: 12px; color: #999; text-align: center; margin-top: 32px;">
            If you don't have GoTogether yet, you'll be prompted to create an account when you tap the link above.
          </p>
        </div>
      `,
    })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Invite email error:', err)
    return NextResponse.json({ error: 'Failed to send invite' }, { status: 500 })
  }
}
