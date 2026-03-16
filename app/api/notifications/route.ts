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

    // Also store in DB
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
    console.error('FCM error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}

// Scheduler endpoint — call this from a cron job
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get all active trips with reminders enabled
    const { data: settings } = await supabase
      .from('reminder_settings')
      .select(`
        *,
        trips(*),
        profiles(push_token, name)
      `)
      .eq('morning_enabled', true)

    const hour = new Date().getHours()
    const isMorning = hour === 7
    const isEvening = hour === 20

    if (!isMorning && !isEvening) {
      return NextResponse.json({ message: 'Not a notification hour' })
    }

    for (const setting of settings || []) {
      const token = setting.profiles?.push_token
      if (!token) continue

      const trip = setting.trips
      const { data: items } = await supabase
        .from('itinerary_items')
        .select('*')
        .eq('trip_id', trip.id)
        .order('sort_order')

      const today = items?.slice(0, 2).map((i: any) => i.title).join(' · ') || 'Nothing scheduled'
      const tomorrow = items?.slice(2, 4).map((i: any) => i.title).join(' · ') || 'Nothing on the books'

      if (isMorning && setting.morning_enabled) {
        await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: trip.id,
            title: `Today in ${trip.destination}`,
            body: today,
            tokens: [token],
          })
        })
      }

      if (isEvening && setting.evening_enabled) {
        await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: trip.id,
            title: `Tomorrow's plan`,
            body: `Here's what's coming up: ${tomorrow}`,
            tokens: [token],
          })
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Scheduler error:', err)
    return NextResponse.json({ error: 'Scheduler failed' }, { status: 500 })
  }
}
