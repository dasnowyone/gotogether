import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: Request) {
  const { tripId, userId, type, title, body } = await req.json()

  try {
    // Save to notifications table
    await supabase.from('notifications').insert({
      trip_id: tripId,
      user_id: userId,
      type,
      title,
      body,
    })

    // Get user's push token
    const { data: profile } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', userId)
      .single()

    // Send Firebase push notification if token exists
    if (profile?.push_token) {
      await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `key=${process.env.FIREBASE_SERVER_KEY}`,
        },
        body: JSON.stringify({
          to: profile.push_token,
          notification: { title, body },
          data: { tripId, type },
        }),
      })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
