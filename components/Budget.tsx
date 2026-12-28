'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { centsToText, formatCents, parseCents, toCents, type Expense } from '@/lib/money'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

type Props = { tripId: string; currency: string; userId: string; expenses: Expense[] }

// ── SCREEN ──
// Your own budget for the trip. The database shows it to nobody else.
export default function Budget({ tripId, currency, userId, expenses }: Props) {
  const [budget, setBudget]   = useState<number | null>(null) // in cents
  const [loaded, setLoaded]   = useState(false)
  const [editing, setEditing] = useState(false)
  const [amount, setAmount]   = useState('')
  const [error, setError]     = useState('')
  const [saving, setSaving]   = useState(false)

  // ── DATA ──
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('trip_budgets').select('amount, currency')
      .eq('trip_id', tripId).eq('user_id', userId).maybeSingle<{ amount: number; currency: string }>()
    if (error) { console.error('Budget error:', error); return }
    // A budget set before the trip's currency changed no longer applies.
    setBudget(data && data.currency === currency ? toCents(data.amount) : null)
    setLoaded(true)
  }, [tripId, userId, currency])
  useEffect(() => { load() }, [load])

  const finish = async (failed: { message: string } | null, message: string) => {
    if (failed) { console.error('Save budget error:', failed); setError(message) } else { await load(); setEditing(false) }
    setSaving(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const cents = parseCents(amount)
    if (!cents) { setError('Enter an amount, such as 500.'); return }
    setSaving(true); setError('')
    const { error } = await supabase.from('trip_budgets')
      .upsert({ trip_id: tripId, user_id: userId, amount: centsToText(cents), currency })
    await finish(error, 'Your budget couldn\'t be saved. Please try again.')
  }

  const handleRemove = async () => {
    setSaving(true); setError('')
    const { error } = await supabase.from('trip_budgets').delete().eq('trip_id', tripId).eq('user_id', userId)
    await finish(error, 'Your budget couldn\'t be removed. Please try again.')
  }

  const openForm = () => { setAmount(budget ? centsToText(budget) : ''); setError(''); setEditing(true) }

  if (!loaded) return null

  // ── FORM ──
  if (editing) return (
    <form style={cardStyle} onSubmit={handleSave}>
      <label style={labelStyle}>Your budget in {currency}
        <input style={inputStyle} value={amount} inputMode="decimal" placeholder="0.00" autoFocus onChange={e => setAmount(e.target.value)} />
      </label>
      <p style={{...mutedStyle,margin:'-6px 0 14px'}}>Only you can see this.</p>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="button" style={linkBtnStyle} onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
        {budget !== null && <button type="button" style={{...linkBtnStyle,color:'#c83232',marginLeft:'auto'}} onClick={handleRemove} disabled={saving}>Remove</button>}
      </div>
    </form>
  )

  if (budget === null) return <button style={{...linkBtnStyle,display:'block'}} onClick={openForm}>Set your budget</button>

  // ── SUMMARY ──
  const spent = expenses.flatMap(e => e.expense_splits).filter(s => s.user_id === userId).reduce((sum, s) => sum + toCents(s.amount), 0)
  const left = budget - spent
  return (
    <section style={cardStyle}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <h2 style={{fontSize:16,margin:0}}>Your budget</h2>
        <button style={linkBtnStyle} aria-label="Edit your budget" onClick={openForm}>Edit</button>
      </div>
      <p style={{margin:'4px 0 10px',fontSize:18,fontWeight:600,color:left < 0 ? '#c83232' : 'inherit'}}>
        {left < 0 ? `${formatCents(-left, currency)} over` : `${formatCents(left, currency)} left`}
      </p>
      <div aria-hidden style={{height:8,borderRadius:4,background:'#e8f1ee',overflow:'hidden'}}>
        <div style={{height:'100%',width:`${Math.min(100, spent / budget * 100)}%`,background:left < 0 ? '#c83232' : '#1a9e7a'}} />
      </div>
      <p style={mutedStyle}>Your share so far is {formatCents(spent, currency)} of {formatCents(budget, currency)}. Only you can see this.</p>
    </section>
  )
}
