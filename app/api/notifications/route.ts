import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

export async function POST(req: Request) {
  const { tripId, userId, title, body, pushToken } = await req.json()

  try {
    // Save to notifications table
    await supabase.from('notifications').insert({
      trip_id: tripId,
      user_id: userId,
      title,
      body,
    })

    // Send Firebase push notification if token exists
    if (pushToken) {
      const firebaseRes = await fetch(
        `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.FIREBASE_SERVER_KEY}`,
          },
          body: JSON.stringify({
            message: {
              token: pushToken,
              notification: { title, body },
              webpush: {
                notification: {
                  title,
                  body,
                  icon: '/icon-192.png',
                },
              },
            },
          }),
        }
      )
      if (!firebaseRes.ok) {
        console.error('FCM error:', await firebaseRes.text())
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}

// Called by a scheduler (Supabase Edge Function or cron)
// to send daily morning and evening reminders
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') // 'morning' or 'evening'
  const secret = searchParams.get('secret')

  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get all active trips with reminders enabled
    const { data: settings } = await supabase
      .from('reminder_settings')
      .select(`
        *,
        trips (id, name, destination, dates),
        profiles (id, name, push_token)
      `)
      .eq(type === 'morning' ? 'morning_enabled' : 'evening_enabled', true)

    if (!settings) return NextResponse.json({ sent: 0 })

    let sent = 0
    for (const setting of settings) {
      const trip = setting.trips as any
      const profile = setting.profiles as any
      if (!profile?.push_token) continue

      const title = type === 'morning'
        ? `Good morning! Today in ${trip.destination}`
        : `Tomorrow's plan for ${trip.name}`

      const body = type === 'morning'
        ? `Check your itinerary for today's activities.`
        : `See what's coming up tomorrow so you're ready.`

      await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: trip.id,
          userId: profile.id,
          title,
          body,
          pushToken: profile.push_token,
        }),
      })
      sent++
    }

    return NextResponse.json({ sent })
  } catch (err) {
    console.error('Cron error:', err)
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 })
  }
}
