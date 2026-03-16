import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { token, title, body } = await req.json()

  try {
    const response = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `key=${process.env.FIREBASE_SERVER_KEY}`,
      },
      body: JSON.stringify({
        to: token,
        notification: { title, body },
        data: { click_action: 'FLUTTER_NOTIFICATION_CLICK' },
      }),
    })
    const data = await response.json()
    return NextResponse.json({ success: true, data })
  } catch (err) {
    console.error('FCM error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}
