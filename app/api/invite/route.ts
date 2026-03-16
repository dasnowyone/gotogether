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
          <h1 style="font-size: 28px; margin-bottom: 8px;">
            Go<em style="color: #1a9e7a;">Together</em>
          </h1>
          <p style="font-size: 16px; color: #333; margin-bottom: 24px;">
            <strong>${inviterName}</strong> invited you to join their trip to 
            <strong>${destination}</strong>.
          </p>
          <a href="${joinUrl}" style="
            display: inline-block;
            background: #1a9e7a;
            color: white;
            padding: 14px 28px;
            border-radius: 10px;
            text-decoration: none;
            font-weight: 600;
            font-size: 15px;
            margin-bottom: 24px;
          ">
            Join ${tripName}
          </a>
          <p style="font-size: 12px; color: #999;">
            If you don't have GoTogether yet, this link will take you to download the app first.
            Your invite will be waiting when you sign in.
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
