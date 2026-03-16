import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { userId, tripId, title, body, token } = await req.json()

  // Store notification in Supabase
  await supabase.from('notifications').insert({
    user_id: userId,
    trip_id: tripId,
    title,
    body,
  })

  // Send push via Firebase
  if (token) {
    const firebaseUrl = `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`
    await fetch(firebaseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.FIREBASE_SERVER_KEY}`,
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          webpush: {
            notification: {
              title,
              body,
              icon: '/icon.png',
            },
          },
        },
      }),
    })
  }

  return NextResponse.json({ success: true })
}
