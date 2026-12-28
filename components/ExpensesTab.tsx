'use client'
import { useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Balances from '@/components/Balances'
import Budget from '@/components/Budget'
import CurrencySelect from '@/components/CurrencySelect'
import { TRIP_CURRENCIES, convertCents, fetchRate, isRate } from '@/lib/currency'
import { centsToText, formatCents, parseCents, splitEqually, toCents, type Expense, type Settlement } from '@/lib/money'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── TYPES ──
type Person = { id: string; name: string }
// Starts a new expense from an itinerary item, split among the people joining it.
export type ExpenseDraft = { itemId: string; name: string; people: string[] }
type Props = {
  tripId: string; currency: string; tripCreator: string | null; userId: string; people: Person[]
  expenses: Expense[]; settlements: Settlement[]; items: { id: string; title: string }[]; draft: ExpenseDraft | null; onChange: () => Promise<void>
}

// ── SCREEN ──
export default function ExpensesTab({ tripId, currency, tripCreator, userId, people, expenses, settlements, items, draft, onChange }: Props) {
  const [editing, setEditing] = useState<string | null>(draft ? 'new' : null) // an expense id, or 'new'
  const [fromItem, setFromItem] = useState(draft)

  const nameOf = (id: string | null) => people.find(p => p.id === id)?.name ?? 'Someone'
  const itemTitle = (id?: string | null) => items.find(i => i.id === id)?.title
  // Closes only the form it was called for, so one opened while another was saving stays open.
  const close = (form: string) => setEditing(now => now === form ? null : now)
  const form = (expense?: Expense) => (
    <ExpenseForm key={expense?.id ?? 'new'} tripId={tripId} currency={currency} userId={userId} people={people} expense={expense} draft={expense ? null : fromItem}
      onCancel={() => close(expense?.id ?? 'new')} onSaved={async () => { await onChange(); close(expense?.id ?? 'new') }} />
  )

  return (
    <>
      <Balances tripId={tripId} currency={currency} userId={userId} expenses={expenses} settlements={settlements} nameOf={nameOf} onChange={onChange} />
      <Budget tripId={tripId} currency={currency} userId={userId} expenses={expenses} />
      {editing === 'new'
        ? form()
        : <button style={{...btnStyle,margin:'4px 0 16px'}} onClick={() => { setFromItem(null); setEditing('new') }}>Add expense</button>}
      {!expenses.length && editing !== 'new' && (
        <div style={{...cardStyle,color:'#666'}}>
          <p style={{margin:0}}>No expenses yet.</p>
          {tripCreator === userId && !settlements.length && <TripCurrency tripId={tripId} currency={currency} onChange={onChange} />}
        </div>
      )}
      {expenses.map(expense => editing === expense.id ? form(expense) : (
        <div key={expense.id} style={{...cardStyle,display:'flex',justifyContent:'space-between',gap:16}}>
          <div>
            <strong>{expense.name}</strong>
            <p style={mutedStyle}>Paid by {expense.paid_by === userId ? 'you' : expense.paid_by ? nameOf(expense.paid_by) : expense.paid_by_name || 'someone'}</p>
            {itemTitle(expense.itinerary_item_id) && <p style={{...mutedStyle,fontSize:13}}>For: {itemTitle(expense.itinerary_item_id)}</p>}
            {expense.expense_splits.length
              ? expense.expense_splits.map(share => (
                  <p key={share.user_id} style={{...mutedStyle,fontSize:13}}>{share.user_id === userId ? 'Your share' : nameOf(share.user_id)}: {formatCents(toCents(share.amount), currency)}</p>
                ))
              : <p style={{...mutedStyle,color:'#9a5b00'}}>Not split yet</p>}
          </div>
          <div style={{textAlign:'right'}}>
            <strong style={{whiteSpace:'nowrap'}}>{formatCents(toCents(expense.amount), currency)}</strong>
            {expense.original_currency && (
              <p style={{...mutedStyle,fontSize:13}}>
                {formatCents(toCents(expense.original_amount!), expense.original_currency)}<br />1 {expense.original_currency} = {expense.exchange_rate} {currency}
              </p>
            )}
            {[expense.created_by, expense.paid_by, tripCreator].includes(userId) && (
              <div><button style={linkBtnStyle} aria-label={`Edit ${expense.name}`} onClick={() => setEditing(expense.id)}>Edit</button></div>
            )}
          </div>
        </div>
      ))}
    </>
  )
}

// ── COMPONENTS ──
// Shown to the organizer until the first expense. After that the currency is fixed.
function TripCurrency({ tripId, currency, onChange }: { tripId: string; currency: string; onChange: () => Promise<void> }) {
  const [error, setError] = useState('')
  const change = async (code: string) => {
    setError('')
    const { error } = await supabase.from('trips').update({ currency: code }).eq('id', tripId)
    if (error) { console.error('Trip currency error:', error); setError('The currency couldn\'t be changed. Please try again.') }
    await onChange()
  }
  return (
    <div style={{marginTop:14}}>
      <CurrencySelect label="Trip currency" value={currency} options={TRIP_CURRENCIES} onChange={change} />
      <p style={{...mutedStyle,fontSize:13}}>Totals and debts use this. You can&apos;t change it after the first expense.</p>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
    </div>
  )
}

function ExpenseForm({ tripId, currency, userId, people, expense, draft, onCancel, onSaved }: {
  tripId: string; currency: string; userId: string; people: Person[]; expense?: Expense; draft: ExpenseDraft | null; onCancel: () => void; onSaved: () => Promise<void>
}) {
  const saved = new Map(expense?.expense_splits.map(s => [s.user_id, toCents(s.amount)]))
  const wasEqual = !saved.size || isEqualSplit(Array.from(saved.values()))

  const [name, setName]         = useState(expense?.name ?? draft?.name ?? '')
  const [amount, setAmount]     = useState(expense ? centsToText(toCents(expense.original_amount ?? expense.amount)) : '')
  const [paidIn, setPaidIn]     = useState(expense?.original_currency ?? currency)
  const [rate, setRate]         = useState(expense?.exchange_rate ? String(expense.exchange_rate) : '')
  const [rateNote, setRateNote] = useState('')
  const latestPaidIn            = useRef(paidIn)
  const [payer, setPayer]       = useState(expense ? expense.paid_by ?? '' : userId)
  const [mode, setMode]         = useState<'equal' | 'exact'>(wasEqual ? 'equal' : 'exact')
  const [included, setIncluded] = useState(() =>
    people.filter(p => saved.size ? saved.has(p.id) : !draft || draft.people.includes(p.id)).map(p => p.id))
  const [exact, setExact]       = useState<Record<string, string>>(() =>
    wasEqual ? {} : Object.fromEntries(Array.from(saved, ([id, cents]) => [id, centsToText(cents)])))
  const [error, setError]       = useState('')
  const [saving, setSaving]     = useState(false)

  const itemId = expense?.itinerary_item_id ?? draft?.itemId
  const foreign = paidIn !== currency
  const typed = parseCents(amount)
  // The total and every share are in the trip's currency.
  const total = !foreign || typed === null ? typed : isRate(rate) ? convertCents(typed, rate) : null
  const inOrder = people.filter(p => included.includes(p.id))
  const equalShares = total && inOrder.length ? splitEqually(total, inOrder.length) : []
  const exactCents = people.map(p => exact[p.id]?.trim() ? parseCents(exact[p.id]) : 0)
  const left = total === null || exactCents.includes(null) ? null : total - exactCents.reduce<number>((sum, c) => sum + c!, 0)

  const changePaidIn = async (code: string) => {
    setPaidIn(code); setRate(''); setRateNote('')
    latestPaidIn.current = code
    if (code === currency) return
    setRateNote('Getting the latest rate...')
    const latest = await fetchRate(code, currency)
    if (latestPaidIn.current !== code) return // they picked another currency while this loaded
    if (latest) setRate(typedRate => typedRate || latest)
    setRateNote(latest
      ? 'Latest daily rate from frankfurter.dev. Change it if your card or cash used a different one.'
      : 'The latest rate couldn\'t be loaded. Enter the rate you were charged.')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Add what the expense was for.'); return }
    if (!typed) { setError('Enter an amount, such as 42.50.'); return }
    if (foreign && !isRate(rate)) { setError(`Enter how much 1 ${paidIn} is worth in ${currency}, such as 1.08.`); return }
    if (!total) { setError(`That comes to less than one cent in ${currency}.`); return }
    if (!payer) { setError('Choose who paid.'); return }
    if (mode === 'equal' && !inOrder.length) { setError('Choose at least one person to split it with.'); return }
    if (mode === 'exact' && left === null) { setError('Check each person\'s amount. Use numbers such as 12.50.'); return }
    if (mode === 'exact' && left !== 0) { setError(`The shares must add up to ${formatCents(total, currency)}.`); return }

    const shares = mode === 'equal'
      ? inOrder.map((p, i) => ({ user_id: p.id, cents: equalShares[i] }))
      : people.map((p, i) => ({ user_id: p.id, cents: exactCents[i]! }))

    setSaving(true); setError('')
    const { error } = await supabase.rpc('save_expense', {
      edit_id: expense?.id ?? null,
      for_trip: tripId,
      expense_name: name,
      total: centsToText(total),
      payer,
      shares: shares.filter(s => s.cents > 0).map(s => ({ user_id: s.user_id, amount: centsToText(s.cents) })),
      ...(itemId && { for_item: itemId }),
      ...(foreign && { original_total: centsToText(typed), original_code: paidIn, rate }),
    })
    if (error) {
      console.error('Save expense error:', error)
      setError('This expense couldn\'t be saved. Please try again.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  const handleDelete = async () => {
    if (!expense || !window.confirm(`Delete "${expense.name}" for everyone? This changes who owes whom.`)) return
    setSaving(true); setError('')
    const { error } = await supabase.from('expenses').delete().eq('id', expense.id)
    if (error) {
      console.error('Delete expense error:', error)
      setError('This expense couldn\'t be deleted. Please try again.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  return (
    <form style={cardStyle} onSubmit={handleSave}>
      <label style={labelStyle}>What was it for?
        <input style={inputStyle} value={name} maxLength={120} autoFocus onChange={e => setName(e.target.value)} />
      </label>
      <label style={labelStyle}>Amount
        <input style={inputStyle} value={amount} inputMode="decimal" placeholder="0.00" onChange={e => setAmount(e.target.value)} />
      </label>
      <CurrencySelect label="Currency" value={paidIn} onChange={changePaidIn} />
      {foreign && (
        <>
          <label style={labelStyle}>1 {paidIn} in {currency}
            <input style={inputStyle} value={rate} inputMode="decimal" onChange={e => setRate(e.target.value.trim())} />
          </label>
          {rateNote && <p role="status" style={{...mutedStyle,fontSize:13,margin:'-6px 0 14px'}}>{rateNote}</p>}
          {!!total && <p style={{margin:'0 0 14px',fontSize:15}}>Comes to <strong>{formatCents(total, currency)}</strong></p>}
        </>
      )}
      <label style={labelStyle}>Paid by
        <select style={{...inputStyle,background:'#fff'}} value={payer} onChange={e => setPayer(e.target.value)}>
          {!payer && <option value="">Choose a person</option>}
          {people.map(p => <option key={p.id} value={p.id}>{p.id === userId ? `${p.name} (you)` : p.name}</option>)}
        </select>
      </label>

      <fieldset style={{border:'none',padding:0,margin:'0 0 14px'}}>
        <legend style={{...labelStyle,padding:0,marginBottom:6}}>Split</legend>
        <div style={{display:'flex',gap:20,marginBottom:8}}>
          {([['equal', 'Equally'], ['exact', foreign ? `Exact amounts in ${currency}` : 'Exact amounts']] as const).map(([value, label]) => (
            <label key={value} style={{display:'flex',alignItems:'center',gap:8,fontSize:15,padding:'8px 0'}}>
              <input type="radio" name="split" checked={mode === value} onChange={() => setMode(value)} />{label}
            </label>
          ))}
        </div>
        {mode === 'equal' && people.map(p => {
          const position = inOrder.findIndex(x => x.id === p.id)
          return (
            <label key={p.id} style={{display:'flex',alignItems:'center',gap:10,fontSize:15,padding:'8px 0'}}>
              <input type="checkbox" checked={position >= 0}
                onChange={e => setIncluded(ids => e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id))} />
              <span style={{flex:1}}>{p.name}</span>
              {position >= 0 && equalShares.length > 0 && <span style={{color:'#666'}}>{formatCents(equalShares[position], currency)}</span>}
            </label>
          )
        })}
        {mode === 'exact' && (
          <>
            {people.map(p => (
              <label key={p.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,fontSize:15,marginBottom:8}}>
                <span>{p.name}</span>
                <input style={{...inputStyle,width:120,margin:0,textAlign:'right'}} inputMode="decimal" placeholder="0.00"
                  value={exact[p.id] ?? ''} onChange={e => setExact(all => ({ ...all, [p.id]: e.target.value }))} />
              </label>
            ))}
            {left !== null && (
              <p style={{...mutedStyle,textAlign:'right',color:left === 0 ? '#14785c' : '#9a5b00'}}>
                {left === 0 ? 'Adds up' : left > 0 ? `${formatCents(left, currency)} left to assign` : `${formatCents(-left, currency)} too much`}
              </p>
            )}
          </>
        )}
      </fieldset>

      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={saving}>Cancel</button>
        {expense && <button type="button" style={{...linkBtnStyle,color:'#c83232',marginLeft:'auto'}} onClick={handleDelete} disabled={saving}>Delete</button>}
      </div>
    </form>
  )
}

// ── HELPERS ──
const isEqualSplit = (cents: number[]) => Math.max(...cents) - Math.min(...cents) <= 1
