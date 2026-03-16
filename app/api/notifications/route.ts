import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { tripId, title, body, tokens } = await req.json()

  try {
    // Send via Firebase Cloud Messaging
    const fcmRes = await fetch('https://fcm.googleapis.com/v1/projects/' + process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID + '/messages:send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + process.env.FIREBASE_SERVER_KEY,
      },
      body: JSON.stringify({
        message: {
          notification: { title, body },
          tokens,
        }
      })
    })

    if (!fcmRes.ok) throw new Error('FCM send failed')

    // Also store in Supabase notifications table
    await supabase.from('notifications').insert(
      tokens.map((token: string) => ({
        trip_id: tripId,
        title,
        body,
        type: 'reminder',
      }))
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}
