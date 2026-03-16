import { Resend } from 'resend'
import { NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: Request) {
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

          <h2 style="font-size: 20px; font-weight: 600; margin-bottom: 8px;">
            You're invited to ${tripName}
          </h2>
          <p style="color: #444; font-size: 14px; line-height: 1.6; margin-bottom: 8px;">
            ${inviterName} is planning a trip to <strong>${destination}</strong> and wants you in.
          </p>
          <p style="color: #444; font-size: 14px; line-height: 1.6; margin-bottom: 32px;">
            Tap the button below to join the trip, see the itinerary, and vote on activities.
          </p>

          <a href="${joinUrl}" style="display: inline-block; background: #1a9e7a; color: #fff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-size: 14px; font-weight: 600;">
            Join the Trip
          </a>

          <p style="color: #999; font-size: 11px; margin-top: 32px;">
            If you don't have GoTogether yet, the link will take you to download it first.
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
