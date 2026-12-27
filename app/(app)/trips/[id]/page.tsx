'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import InvitePeople from '@/components/InvitePeople'
import ItineraryTab, { ITEM_FIELDS, type Item } from '@/components/ItineraryTab'
import { useUser } from '@/lib/useUser'
import { pageStyle, columnStyle, cardStyle, linkBtnStyle, mutedStyle, errorStyle } from '@/lib/styles'

// ── TYPES ──
type Trip = { id: string; name: string; destination: string; dates: string | null }
type Expense = { id: string; name: string; amount: number; paid_by_name: string | null }
type Member = { id: string; user_id: string; role: string | null; color: string | null; profiles: { name: string | null } | null }
type TripData = { trip: Trip; items: Item[]; expenses: Expense[]; members: Member[] }

const TABS = ['Itinerary', 'Expenses', 'Members'] as const
type Tab = typeof TABS[number]

// ── SCREEN ──
export default function TripDetailPage({ params }: { params: { id: string } }) {
  const user = useUser()
  const [data, setData]     = useState<TripData | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [tab, setTab]       = useState<Tab>('Itinerary')

  // ── DATA ──
  const load = useCallback(async () => {
    const [trip, items, expenses, members] = await Promise.all([
      supabase.from('trips').select('id, name, destination, dates').eq('id', params.id).maybeSingle(),
      supabase.from('itinerary_items').select(ITEM_FIELDS).eq('trip_id', params.id)
        .order('item_date', { nullsFirst: false }).order('start_time', { nullsFirst: true }).order('sort_order').order('created_at').returns<Item[]>(),
      supabase.from('expenses').select('id, name, amount, paid_by_name').eq('trip_id', params.id).order('created_at', { ascending: false }),
      supabase.from('trip_members').select('id, user_id, role, color, profiles(name)').eq('trip_id', params.id).order('joined_at').returns<Member[]>(),
    ])
    // 22P02 = the id in the address isn't a valid trip id
    if (trip.error?.code === '22P02' || (!trip.error && !trip.data)) { setStatus('missing'); return }
    // A failed refresh keeps the last loaded trip on screen.
    const error = trip.error || items.error || expenses.error || members.error
    if (error) { console.error('Trip error:', error); setStatus(s => s === 'ready' ? s : 'error'); return }
    setData({ trip: trip.data!, items: items.data!, expenses: expenses.data!, members: members.data! })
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
        <Link href="/trips" style={{color:'#1a9e7a',fontSize:14,fontWeight:600,textDecoration:'none'}}>← Your trips</Link>

        {status === 'loading' && <p style={{...mutedStyle,marginTop:20}}>Loading...</p>}
        {status === 'error' && <p role="alert" style={{...errorStyle,marginTop:20}}>This trip couldn&apos;t be loaded. Refresh the page to try again.</p>}
        {status === 'missing' && (
          <div style={{...cardStyle,marginTop:20}}>
            <strong>Trip not found</strong>
            <p style={mutedStyle}>It may have been deleted, or you may not be a member of it.</p>
          </div>
        )}

        {status === 'ready' && data && (
          <>
            <h1 style={{fontSize:26,margin:'16px 0 0',overflowWrap:'anywhere'}}>{data.trip.name}</h1>
            <p style={{...mutedStyle,overflowWrap:'anywhere'}}>{data.trip.destination} · {data.trip.dates || 'Dates TBD'}</p>
            <nav aria-label="Trip sections" style={{display:'flex',gap:24,borderBottom:'1px solid #cfe5de',margin:'16px 0'}}>
              {TABS.map(name => (
                <button
                  key={name}
                  aria-current={tab === name ? 'page' : undefined}
                  onClick={() => setTab(name)}
                  style={{...linkBtnStyle,padding:'12px 0',color:tab === name ? '#1a9e7a' : '#666',
                    borderBottom:tab === name ? '2px solid #1a9e7a' : '2px solid transparent'}}
                >{name}</button>
              ))}
            </nav>
            {tab === 'Itinerary' && <ItineraryTab tripId={data.trip.id} items={data.items} onChange={load} />}
            {tab === 'Expenses' && <ExpensesTab expenses={data.expenses} />}
            {tab === 'Members' && <MembersTab members={data.members} userId={user?.id} tripId={data.trip.id} />}
          </>
        )}
      </div>
    </main>
  )
}

// ── COMPONENTS ──
function EmptyCard({ title }: { title: string }) {
  return <div style={{...cardStyle,color:'#666'}}>{title}</div>
}

function ExpensesTab({ expenses }: { expenses: Expense[] }) {
  if (!expenses.length) return <EmptyCard title="No expenses yet." />
  return (
    <>
      {expenses.map(expense => (
        <div key={expense.id} style={{...cardStyle,display:'flex',justifyContent:'space-between',gap:16}}>
          <div>
            <strong>{expense.name}</strong>
            {expense.paid_by_name && <p style={mutedStyle}>Paid by {expense.paid_by_name}</p>}
          </div>
          <strong style={{whiteSpace:'nowrap'}}>{formatMoney(expense.amount)}</strong>
        </div>
      ))}
    </>
  )
}

function MembersTab({ members, userId, tripId }: { members: Member[]; userId?: string; tripId: string }) {
  return (
    <>
      <InvitePeople tripId={tripId} />
      {members.map(member => {
        const name = member.profiles?.name || 'Unnamed member'
        return (
          <div key={member.id} style={{...cardStyle,display:'flex',alignItems:'center',gap:12}}>
            <span aria-hidden style={{width:36,height:36,borderRadius:'50%',background:member.color || '#1a9e7a',color:'#fff',
              display:'flex',alignItems:'center',justifyContent:'center',fontWeight:600,flexShrink:0}}>{name[0].toUpperCase()}</span>
            <div>
              <strong>{name}{member.user_id === userId && ' (you)'}</strong>
              {member.role === 'organizer' && <p style={mutedStyle}>Organizer</p>}
            </div>
          </div>
        )
      })}
    </>
  )
}

// ── HELPERS ──
function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}
