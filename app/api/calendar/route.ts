import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { Item } from '@/components/ItineraryTab'
import { calendarFile, isTimeZone } from '@/lib/calendar'

// ── CALENDAR FILE ──
// Sent by a plain form, so phones open the file themselves. It reads the trip as the signed-in person,
// so the database's access rules decide what they get.
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData()
    const [token, tripId, zone] = ['token', 'tripId', 'zone'].map(name => String(form.get(name) ?? ''))
    if (!isTimeZone(zone)) return NextResponse.json({ error: 'Unknown time zone' }, { status: 400 })

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        headers: { Authorization: `Bearer ${token}` },
        fetch: (url, options) => fetch(url, { ...options, cache: 'no-store' }),
      },
    })
    const { data: { user } } = await db.auth.getUser(token)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const [trip, items, people] = await Promise.all([
      db.from('trips').select('name').eq('id', tripId).maybeSingle(),
      db.from('itinerary_items').select('id, section, title, sub, item_date, start_time, end_time, location, confirmation')
        .eq('trip_id', tripId).order('item_date').order('start_time').returns<Item[]>(),
      db.from('itinerary_people').select('item_id, user_id').eq('trip_id', tripId),
    ])
    const error = trip.error || items.error || people.error
    if (error) throw error
    if (!trip.data) return NextResponse.json({ error: 'Trip not found' }, { status: 404 })

    // Only what they're joining. Nobody chosen for an item means everyone is.
    const mine = items.data!.filter(item => {
      const chosen = people.data!.filter(p => p.item_id === item.id)
      return !chosen.length || chosen.some(p => p.user_id === user.id)
    })
    return new NextResponse(calendarFile(trip.data.name, mine, zone), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="trip.ics"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('Calendar error:', err)
    return NextResponse.json({ error: 'Could not make the calendar file' }, { status: 500 })
  }
}
