import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  const { to, inviterName, tripName, destination, joinUrl } = await req.json()

  if (!to || !joinUrl) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  try {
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
            <strong>${inviterName}</strong> has invited you to join their trip to
            <strong>${destination}</strong> on GoTogether.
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
