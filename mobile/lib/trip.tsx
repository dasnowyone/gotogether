import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_CURRENCY } from '@/lib/currency'
import type { Expense, Settlement } from '@/lib/money'
import { useUserId } from '@/lib/session'
import { supabase } from '@/lib/supabase'
import type { Idea, Item, TripData } from '@/lib/types'
import { useActive } from '@/lib/useActive'

// ── TYPES ──
type Status = 'loading' | 'ready' | 'missing' | 'error'
type TripContext = TripData & {
  userId: string; isOrganizer: boolean; reload: () => Promise<void>; nameOf: (id: string | null) => string
}
type Member = { user_id: string; color: string | null; profiles: { name: string | null; former: boolean } | null }

// ── ONE TRIP, SHARED BY ITS TABS ──
const Context = createContext<TripContext | null>(null)
export function useTrip() {
  const trip = useContext(Context)
  if (!trip) throw new Error('useTrip needs a TripProvider')
  return trip
}

export function TripProvider({ id, children }: { id: string; children: (status: Status, name: string) => ReactNode }) {
  const userId = useUserId()
  const [data, setData]     = useState<TripData | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  const reload = useCallback(async () => {
    const [trip, items, itemPeople, checklist, ideas, expenses, settlements, members] = await Promise.all([
      supabase.from('trips').select('*').eq('id', id).maybeSingle(),
      supabase.from('itinerary_items').select('id, section, title, sub, item_date, start_time, end_time, location, confirmation, kind, provider, flight_number, end_date, end_location').eq('trip_id', id)
        .order('item_date', { nullsFirst: false }).order('start_time', { nullsFirst: true }).order('sort_order').order('created_at').returns<Item[]>(),
      supabase.from('itinerary_people').select('item_id, user_id').eq('trip_id', id),
      supabase.from('checklist_items').select('id, title, assigned_to, done').eq('trip_id', id).order('created_at'),
      supabase.from('votes').select('id, title, meta, created_by, vote_responses(user_id, response)')
        .eq('trip_id', id).is('item_id', null).order('created_at').returns<Idea[]>(),
      supabase.from('expenses').select('*, expense_splits(user_id, amount)')
        .eq('trip_id', id).order('created_at', { ascending: false }).returns<Expense[]>(),
      supabase.from('settlements').select('id, from_user, to_user, amount, created_at').eq('trip_id', id)
        .order('created_at', { ascending: false }).returns<Settlement[]>(),
      supabase.from('trip_members').select('user_id, color, profiles(name, former)').eq('trip_id', id).order('joined_at').returns<Member[]>(),
    ])
    // 22P02 = the id in the link isn't a valid trip id
    if (trip.error?.code === '22P02' || (!trip.error && !trip.data)) { setStatus('missing'); return }
    // A failed refresh keeps the last loaded trip on screen.
    const failed = [trip, items, itemPeople, checklist, ideas, expenses, settlements, members].find(r => r.error)
    if (failed) { console.error('Trip error:', failed.error); setStatus(s => s === 'ready' ? s : 'error'); return }
    const everyone = members.data!.map(m => ({ id: m.user_id, name: m.profiles?.name || 'Unnamed member', color: m.color || '#1a9e7a', former: !!m.profiles?.former }))
    setData({
      trip: { ...trip.data!, currency: trip.data!.currency ?? DEFAULT_CURRENCY },
      items: items.data!, itemPeople: itemPeople.data!, checklist: checklist.data!, ideas: ideas.data!, expenses: expenses.data!, settlements: settlements.data!,
      everyone, people: everyone.filter(p => !p.former),
    })
    setStatus('ready')
  }, [id])

  useEffect(() => { reload() }, [reload])
  useActive(reload) // so everyone sees the latest plan when they come back

  const value = data && {
    ...data, userId, reload,
    isOrganizer: data.trip.created_by === userId,
    nameOf: (person: string | null) => data.everyone.find(p => p.id === person)?.name ?? 'Someone',
  }
  return <Context.Provider value={value}>{children(status, data?.trip.name ?? '')}</Context.Provider>
}
