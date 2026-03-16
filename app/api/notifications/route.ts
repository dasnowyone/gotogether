import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const { tripId, userId, type, title, body } = await req.json()

  if (!tripId || !userId || !title || !body) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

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
      await fetch('https://fcm.googleapis.com/v1/projects/' + process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID + '/messages:send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.FIREBASE_SERVER_KEY}`,
        },
        body: JSON.stringify({
          message: {
            token: profile.push_token,
            notification: { title, body },
            data: { tripId, type },
          },
        }),
      })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}

// Called by a daily cron job to fire morning and evening reminders
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get all reminder settings that are enabled
    const { data: settings } = await supabase
      .from('reminder_settings')
      .select(`
        *,
        trips (id, name, destination, dates),
        profiles (id, push_token, name)
      `)

    const hour = new Date().getUTCHours()
    const isMorning = hour === 12 // 7am ET = 12 UTC
    const isEvening = hour === 0  // 8pm ET = 0 UTC next day

    if (!isMorning && !isEvening) {
      return NextResponse.json({ message: 'Not a reminder time' })
    }

    for (const setting of settings || []) {
      if (isMorning && setting.morning_enabled) {
        await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: setting.trip_id,
            userId: setting.user_id,
            type: 'Bell',
            title: `Today in ${setting.trips.destination}`,
            body: `Check your itinerary for today's plan.`,
          }),
        })
      }

      if (isEvening && setting.evening_enabled) {
        await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: setting.trip_id,
            userId: setting.user_id,
            type: 'Bell',
            title: `Tomorrow's plan`,
            body: `Here's what's coming up tomorrow on your trip to ${setting.trips.destination}.`,
          }),
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Cron error:', err)
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 })
  }
}
