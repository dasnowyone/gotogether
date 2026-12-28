'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import InvitePeople from '@/components/InvitePeople'
import ChecklistTab, { type ChecklistItem } from '@/components/ChecklistTab'
import ExpensesTab, { type ExpenseDraft } from '@/components/ExpensesTab'
import type { Idea } from '@/components/Ideas'
import ItineraryTab, { ITEM_FIELDS, type Item, type ItemPerson } from '@/components/ItineraryTab'
import Recap from '@/components/Recap'
import TodayTab from '@/components/TodayTab'
import UpdatesLink from '@/components/UpdatesLink'
import { useNow } from '@/lib/useNow'
import { useUser } from '@/lib/useUser'
import { isTripTime, tripProgress, type TripDates } from '@/lib/dates'
import { canRecap, recapText } from '@/lib/recap'
import { DEFAULT_CURRENCY } from '@/lib/currency'
import type { Expense, Settlement } from '@/lib/money'
import { pageStyle, columnStyle, cardStyle, linkBtnStyle, mutedStyle, errorStyle } from '@/lib/styles'

// ── TYPES ──
type Trip = { id: string; name: string; destination: string; dates: string | null; created_by: string | null; currency?: string } & TripDates
type Member = { id: string; user_id: string; color: string | null; profiles: { name: string | null } | null }
type TripData = { trip: Trip; items: Item[]; itemPeople: ItemPerson[]; checklist: ChecklistItem[] | null; ideas: Idea[] | null; expenses: Expense[]; settlements: Settlement[]; members: Member[] }

const TABS = ['Today', 'Itinerary', 'Expenses', 'Checklist', 'Members'] as const
type Tab = typeof TABS[number]

// ── SCREEN ──
export default function TripDetailPage({ params }: { params: { id: string } }) {
  const user = useUser()
  const [data, setData]     = useState<TripData | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [chosenTab, setTab] = useState<Tab | null>(null)
  const now = useNow()
  // Until someone picks a tab, show Today during the trip and the itinerary before it.
  const tab = chosenTab ?? (data && isTripTime(data.trip, now) ? 'Today' : 'Itinerary')
  const [costFor, setCostFor] = useState<ExpenseDraft | null>(null) // set by "Add cost" on an itinerary item

  // ── DATA ──
  const load = useCallback(async () => {
    const [trip, items, itemPeople, checklist, ideas, expenses, settlements, members] = await Promise.all([
      supabase.from('trips').select('*').eq('id', params.id).maybeSingle(),
      supabase.from('itinerary_items').select(ITEM_FIELDS).eq('trip_id', params.id)
        .order('item_date', { nullsFirst: false }).order('start_time', { nullsFirst: true }).order('sort_order').order('created_at').returns<Item[]>(),
      supabase.from('itinerary_people').select('item_id, user_id').eq('trip_id', params.id),
      supabase.from('checklist_items').select('id, title, assigned_to, done').eq('trip_id', params.id).order('created_at'),
      supabase.from('votes').select('id, title, meta, created_by, vote_responses(user_id, response)')
        .eq('trip_id', params.id).is('item_id', null).order('created_at').returns<Idea[]>(),
      supabase.from('expenses').select('*, expense_splits(user_id, amount)')
        .eq('trip_id', params.id).order('created_at', { ascending: false }).returns<Expense[]>(),
      supabase.from('settlements').select('id, from_user, to_user, amount, created_at').eq('trip_id', params.id).order('created_at', { ascending: false }),
      supabase.from('trip_members').select('id, user_id, color, profiles(name)').eq('trip_id', params.id).order('joined_at').returns<Member[]>(),
    ])
    // 22P02 = the id in the address isn't a valid trip id
    if (trip.error?.code === '22P02' || (!trip.error && !trip.data)) { setStatus('missing'); return }
    // A failed refresh keeps the last loaded trip on screen.
    const error = trip.error || items.error || expenses.error || settlements.error || members.error
    if (error) { console.error('Trip error:', error); setStatus(s => s === 'ready' ? s : 'error'); return }
    if (itemPeople.error) console.error('Who is joining error:', itemPeople.error)
    if (checklist.error) console.error('Checklist error:', checklist.error)
    if (ideas.error) console.error('Ideas error:', ideas.error)
    setData({ trip: trip.data!, items: items.data!, itemPeople: itemPeople.data ?? [], checklist: checklist.data, ideas: ideas.data, expenses: expenses.data!, settlements: settlements.data!, members: members.data! })
    setStatus('ready')
  }, [params.id])

  // Reload when someone comes back to the page, so everyone sees the latest plan.
  useEffect(() => {
    if (!user) return
    load()
    const onVisible = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [user, load])

  return (
    <main style={pageStyle}>
      <div style={columnStyle}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <Link href="/trips" style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none'}}>← Your trips</Link>
          {user && <UpdatesLink />}
        </div>

        {status === 'loading' && <p style={{...mutedStyle,marginTop:20}}>Loading...</p>}
        {status === 'error' && <p role="alert" style={{...errorStyle,marginTop:20}}>This trip couldn&apos;t be loaded. Refresh the page to try again.</p>}
        {status === 'missing' && (
          <div style={{...cardStyle,marginTop:20}}>
            <strong>Trip not found</strong>
            <p style={mutedStyle}>It may have been deleted, or you may not be a member of it.</p>
          </div>
        )}

        {status === 'ready' && data && user && (
          <>
            <h1 style={{fontSize:26,margin:'16px 0 0',overflowWrap:'anywhere'}}>{data.trip.name}</h1>
            <p style={{...mutedStyle,overflowWrap:'anywhere'}}>{data.trip.destination} · {[data.trip.dates || 'Dates TBD', tripProgress(data.trip, now)].filter(Boolean).join(' · ')}</p>
            <nav aria-label="Trip sections" style={{display:'flex',gap:16,overflowX:'auto',borderBottom:'1px solid #cfe5de',margin:'16px 0'}}>
              {TABS.map(name => (
                <button
                  key={name}
                  aria-current={tab === name ? 'page' : undefined}
                  onClick={() => { setTab(name); setCostFor(null) }}
                  style={{...linkBtnStyle,padding:'12px 0',flexShrink:0,color:tab === name ? '#1a9e7a' : '#666',
                    borderBottom:tab === name ? '2px solid #1a9e7a' : '2px solid transparent'}}
                >{name}</button>
              ))}
            </nav>
            {tab === 'Today' && (
              <TodayTab trip={data.trip} isOrganizer={data.trip.created_by === user.id} userId={user.id} now={now}
                items={data.items} itemPeople={data.itemPeople} onChange={load}
                recap={canRecap(data.trip, data.items, data.expenses, now) && (
                  <Recap makeText={() => recapText(data.trip, data.items, data.expenses, data.members.map(m => toPerson(m).name), now)} />
                )} />
            )}
            {tab === 'Itinerary' && (
              <ItineraryTab tripId={data.trip.id} userId={user.id} currency={data.trip.currency ?? DEFAULT_CURRENCY} items={data.items} itemPeople={data.itemPeople} people={data.members.map(toPerson)}
                expenses={data.expenses} ideas={data.ideas} isOrganizer={data.trip.created_by === user.id} onChange={load} onAddCost={draft => { setCostFor(draft); setTab('Expenses') }} />
            )}
            {tab === 'Expenses' && (
              <ExpensesTab tripId={data.trip.id} currency={data.trip.currency ?? DEFAULT_CURRENCY} tripCreator={data.trip.created_by} userId={user.id} people={data.members.map(toPerson)}
                expenses={data.expenses} settlements={data.settlements} items={data.items} draft={costFor} onChange={load} />
            )}
            {tab === 'Checklist' && (
              <ChecklistTab tripId={data.trip.id} userId={user.id} items={data.checklist} people={data.members.map(toPerson)} onChange={load} />
            )}
            {tab === 'Members' && <MembersTab members={data.members} userId={user.id} tripId={data.trip.id} tripCreator={data.trip.created_by} />}
          </>
        )}
      </div>
    </main>
  )
}

// ── COMPONENTS ──
function MembersTab({ members, userId, tripId, tripCreator }: { members: Member[]; userId: string; tripId: string; tripCreator: string | null }) {
  return (
    <>
      <InvitePeople tripId={tripId} />
      {members.map(member => {
        const { name } = toPerson(member)
        return (
          <div key={member.id} style={{...cardStyle,display:'flex',alignItems:'center',gap:12}}>
            <span aria-hidden style={{width:36,height:36,borderRadius:'50%',background:member.color || '#1a9e7a',color:'#fff',
              display:'flex',alignItems:'center',justifyContent:'center',fontWeight:600,flexShrink:0}}>{name[0].toUpperCase()}</span>
            <div>
              <strong>{name}{member.user_id === userId && ' (you)'}</strong>
              {member.user_id === tripCreator && <p style={mutedStyle}>Organizer</p>}
            </div>
          </div>
        )
      })}
    </>
  )
}

// ── HELPERS ──
function toPerson(member: Member) {
  return { id: member.user_id, name: member.profiles?.name || 'Unnamed member' }
}
