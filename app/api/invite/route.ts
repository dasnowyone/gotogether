import { Resend } from 'resend'
import { NextResponse } from 'next/server'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: Request) {
  try {
    const { to, inviterName, tripName, destination, joinUrl } = await req.json()

    await resend.emails.send({
      from: 'GoTogether <invites@yourdomain.com>',
      to,
      subject: `${inviterName} invited you to ${tripName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
          <h1 style="font-size: 28px; font-weight: 600; margin-bottom: 4px;">
            Go<em style="color: #1a9e7a;">Together</em>
          </h1>
          <p style="color: #666; margin-bottom: 32px; font-size: 14px;">Plan trips without the chaos</p>

          <h2 style="font-size: 20px; font-weight: 600; margin-bottom: 8px;">
            You're invited to ${tripName}
          </h2>
          <p style="color: #444; font-size: 15px; line-height: 1.6; margin-bottom: 8px;">
            ${inviterName} is planning a trip to <strong>${destination}</strong> and wants you in.
          </p>
          <p style="color: #444; font-size: 15px; line-height: 1.6; margin-bottom: 32px;">
            Join the trip to vote on activities, split expenses, and see AI-picked recommendations tailored to your group.
          </p>

          <a href="${joinUrl}" style="display: inline-block; background: #1a9e7a; color: white; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 15px; margin-bottom: 32px;">
            Join the Trip
          </a>

          <p style="color: #999; font-size: 12px; line-height: 1.6;">
            If you don't have the GoTogether app yet, the link above will take you to download it first. Your invite will be waiting when you sign up.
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
