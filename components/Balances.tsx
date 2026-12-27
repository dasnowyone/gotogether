'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatCents, getDebts, toCents, type Debt, type Expense, type Settlement } from '@/lib/money'
import { btnStyle, cardStyle, errorStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

type Props = {
  tripId: string; userId: string; expenses: Expense[]; settlements: Settlement[]
  nameOf: (id: string | null) => string; onChange: () => Promise<void>
}

// ── SCREEN ──
export default function Balances({ tripId, userId, expenses, settlements, nameOf, onChange }: Props) {
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  if (!expenses.length && !settlements.length) return null

  const debts = getDebts(expenses, settlements)

  const markPaid = async (debt: Debt) => {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('mark_debt_paid', {
      for_trip: tripId, debtor: debt.from, creditor: debt.to, expected: (debt.cents / 100).toFixed(2),
    })
    if (error) {
      console.error('Mark paid error:', error)
      setError(error.message === 'The amount owed has changed'
        ? 'The amount owed just changed. Check the new amount and try again.'
        : 'This couldn\'t be marked as paid. Please try again.')
    }
    await onChange()
    setBusy(false)
  }

  const undo = async (id: string) => {
    setBusy(true); setError('')
    const { error } = await supabase.from('settlements').delete().eq('id', id)
    if (error) { console.error('Undo error:', error); setError('This couldn\'t be undone. Please try again.') }
    await onChange()
    setBusy(false)
  }

  return (
    <section style={cardStyle}>
      <h2 style={{fontSize:16,margin:'0 0 8px'}}>Who owes whom</h2>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      {!debts.length && <p style={mutedStyle}>Everyone is settled up.</p>}
      {debts.map(debt => (
        <div key={debt.from + debt.to} style={{padding:'12px 0',borderBottom:'1px solid #e8f1ee'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}>
            <span>{debtSentence(debt, userId, nameOf)} <strong>{formatCents(debt.cents)}</strong></span>
            {[debt.from, debt.to].includes(userId) && (
              <button style={{...btnStyle,padding:'10px 14px',flexShrink:0}} disabled={busy} onClick={() => markPaid(debt)}>Mark as paid</button>
            )}
          </div>
          <details style={{marginTop:6,fontSize:14,color:'#666'}}>
            <summary style={{cursor:'pointer',padding:'4px 0'}}>What it&apos;s for</summary>
            {debt.lines.map((line, i) => (
              <div key={i} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'3px 0'}}>
                <span>{line.label}</span><span>{formatCents(line.cents)}</span>
              </div>
            ))}
          </details>
        </div>
      ))}
      {settlements.length > 0 && (
        <>
          <h3 style={{fontSize:14,margin:'16px 0 4px'}}>Paid back</h3>
          {settlements.map(paid => (
            <div key={paid.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,fontSize:14,color:'#666'}}>
              <span>{paid.from_user === userId ? 'You' : nameOf(paid.from_user)} paid {paid.to_user === userId ? 'you' : nameOf(paid.to_user)} {formatCents(toCents(paid.amount))}</span>
              {[paid.from_user, paid.to_user].includes(userId) && (
                <button style={linkBtnStyle} disabled={busy} onClick={() => undo(paid.id)}>Undo</button>
              )}
            </div>
          ))}
        </>
      )}
      <p style={{...mutedStyle,fontSize:12,marginTop:12}}>GoTogether only keeps track. Pay each other however you like.</p>
    </section>
  )
}

// ── HELPERS ──
function debtSentence(debt: Debt, userId: string, nameOf: Props['nameOf']) {
  if (debt.from === userId) return `You owe ${nameOf(debt.to)}`
  if (debt.to === userId) return `${nameOf(debt.from)} owes you`
  return `${nameOf(debt.from)} owes ${nameOf(debt.to)}`
}
