import { NextRequest, NextResponse } from 'next/server'
import { adminClient, cronHeaders, isCronCall } from '@/lib/serverSupabase'

export async function POST(req: NextRequest) {
  // Only our own reminder jobs may call this.
  if (!isCronCall(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const supabase = adminClient()
  const { type } = await req.json() // 'morning' or 'evening'

  try {
    // Get all active trips with reminders enabled
    const { data: settings } = await supabase
      .from('reminder_settings')
      .select(`
        *,
        trips(*),
        profiles(push_token, name)
      `)
      .eq(type === 'morning' ? 'morning_enabled' : 'evening_enabled', true)

    if (!settings?.length) return NextResponse.json({ sent: 0 })

    let sent = 0
    for (const setting of settings) {
      const trip = setting.trips
      const profile = setting.profiles
      if (!profile?.push_token || !trip) continue

      // Get today's itinerary items
      const { data: items } = await supabase
        .from('itinerary_items')
        .select('*')
        .eq('trip_id', trip.id)
        .eq('section', 'day')
        .order('sort_order')
        .limit(3)

      const itemText = items?.length
        ? items.map((i: any) => i.title).join(' · ')
        : 'Nothing scheduled — a great day to explore.'

      const title = type === 'morning'
        ? `Today in ${trip.destination}`
        : `Tomorrow's plan`
      const body = type === 'morning'
        ? itemText
        : `Coming up: ${itemText} Get a good night's rest!`

      // Fire the push
      await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/notifications`, {
        method: 'POST',
        headers: cronHeaders(),
        body: JSON.stringify({
          tripId: trip.id,
          title,
          body,
          tokens: [profile.push_token],
        }),
      })

      sent++
    }

    return NextResponse.json({ sent })
  } catch (err) {
    console.error('Reminder scheduler error:', err)
    return NextResponse.json({ error: 'Scheduler failed' }, { status: 500 })
  }
}
