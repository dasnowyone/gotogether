import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  const { to, inviterName, tripName, destination, joinUrl } = await req.json()

  try {
    await resend.emails.send({
      from: 'GoTogether <noreply@yourdomain.com>',
      to,
      subject: `${inviterName} invited you to ${tripName}`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;">
          <div style="font-size:28px;font-weight:600;margin-bottom:8px;">
            Go<em style="color:#1a9e7a">Together</em>
          </div>
          <h2 style="font-size:20px;margin-bottom:12px;">You're invited!</h2>
          <p style="color:#444;line-height:1.6;">
            <strong>${inviterName}</strong> invited you to join <strong>${tripName}</strong> to <strong>${destination}</strong>.
          </p>
          <a href="${joinUrl}" style="display:inline-block;margin-top:20px;padding:14px 28px;background:#1a9e7a;color:#fff;border-radius:12px;text-decoration:none;font-weight:600;font-size:14px;">
            Join the Trip
          </a>
          <p style="margin-top:24px;font-size:12px;color:#999;">
            If you don't have the GoTogether app yet, you'll be prompted to create a free account when you tap the link.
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
