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
          <h1 style="font-size: 28px; margin-bottom: 4px;">Go<em style="color:#1a9e7a;">Together</em></h1>
          <p style="color: #666; font-size: 13px; margin-bottom: 32px;">Group travel, without the chaos.</p>

          <h2 style="font-size: 20px; font-weight: 600; margin-bottom: 8px;">
            ${inviterName} invited you to join a trip
          </h2>
          <p style="font-size: 15px; color: #444; margin-bottom: 4px;">
            <strong>${tripName}</strong> · ${destination}
          </p>
          <p style="font-size: 13px; color: #888; margin-bottom: 32px;">
            Plan together, vote on ideas, split costs, and get personalized picks for your crew.
          </p>

          <a href="${joinUrl}"
            style="display:inline-block; background:#1a9e7a; color:#fff; padding:14px 32px;
            border-radius:10px; text-decoration:none; font-weight:600; font-size:14px;">
            Join the Trip
          </a>

          <p style="font-size: 11px; color: #aaa; margin-top: 32px;">
            If you weren't expecting this, you can ignore this email.
          </p>
        </div>
      `,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Resend error:', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
