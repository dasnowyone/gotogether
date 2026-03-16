import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

export async function POST(req: Request) {
  try {
    const { tripId, userId, title, body, token } = await req.json()

    // Store notification in Supabase
    await supabase.from('notifications').insert({
      trip_id: tripId,
      user_id: userId,
      title,
      body,
      type: 'reminder',
    })

    // Send via Firebase Cloud Messaging
    if (token) {
      const fcmRes = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `key=${process.env.FIREBASE_SERVER_KEY}`,
        },
        body: JSON.stringify({
          to: token,
          notification: { title, body },
          data: { tripId },
        }),
      })

      if (!fcmRes.ok) {
        console.error('FCM error:', await fcmRes.text())
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}
