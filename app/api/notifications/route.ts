import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
)

export async function POST(req: Request) {
  const { tripId, title, body, tokens } = await req.json()

  try {
    // Send via Firebase FCM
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
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('FCM error:', err)
    return NextResponse.json({ error: 'Failed to send notification' }, { status: 500 })
  }
}

// This endpoint is also called by a cron scheduler for daily reminders
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const secret = searchParams.get('secret')

  // Basic protection — only allow calls with the right secret
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get all trips with reminders enabled
    const { data: settings } = await supabase
      .from('reminder_settings')
      .select(`
        *,
        profiles (push_token, name),
        trips (
          id, name, destination, dates,
          itinerary_items (*)
        )
      `)
      .eq('morning_enabled', true)

    if (!settings) return NextResponse.json({ sent: 0 })

    const now = new Date()
    const hour = now.getHours()
    const isMorning = hour === 7
    const isEvening = hour === 20

    let sent = 0

    for (const setting of settings) {
      const trip = (setting as any).trips
      const profile = (setting as any).profiles
      if (!profile?.push_token || !trip) continue

      const items = trip.itinerary_items || []
      const todayItems = items.slice(0, 2).map((i: any) => i.title).join(' · ') || 'A free day — enjoy it!'
      const tomorrowItems = items.slice(1, 3).map((i: any) => i.title).join(' · ') || 'Nothing scheduled yet.'

      if (isMorning && setting.morning_enabled) {
        await fetch(process.env.NEXT_PUBLIC_APP_URL + '/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: trip.id,
            title: `Today in ${trip.destination}`,
            body: todayItems,
            tokens: [profile.push_token],
          })
        })
        sent++
      }

      if (isEvening && setting.evening_enabled) {
        await fetch(process.env.NEXT_PUBLIC_APP_URL + '/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripId: trip.id,
            title: `Tomorrow's plan`,
            body: tomorrowItems,
            tokens: [profile.push_token],
          })
        })
        sent++
      }
    }

    return NextResponse.json({ sent })
  } catch (err) {
    console.error('Cron error:', err)
    return NextResponse.json({ error: 'Cron failed' }, { status: 500 })
  }
}
