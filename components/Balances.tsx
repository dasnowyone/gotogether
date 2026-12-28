'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import PayButtons from '@/components/PayButtons'
import { centsToText, formatCents, getBalances, getPaybacks, toCents, type Balance, type Expense, type Payback, type Settlement } from '@/lib/money'
import { btnStyle, cardStyle, errorStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

type Props = {
  tripId: string; currency: string; userId: string; expenses: Expense[]; settlements: Settlement[]
  nameOf: (id: string | null) => string; onChange: () => Promise<void>
}

// ── SCREEN ──
export default function Balances({ tripId, currency, userId, expenses, settlements, nameOf, onChange }: Props) {
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  if (!expenses.length && !settlements.length) return null

  const balances = getBalances(expenses, settlements)
  const debts = getPaybacks(balances)
  const netOf = (id: string) => centsToText(balances.find(b => b.id === id)?.net ?? 0)

  const markPaid = async (debt: Payback) => {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('record_payback', {
      for_trip: tripId, debtor: debt.from, creditor: debt.to, payback: centsToText(debt.cents),
      debtor_balance: netOf(debt.from), creditor_balance: netOf(debt.to),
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
            <span>{debtSentence(debt, userId, nameOf)} <strong>{formatCents(debt.cents, currency)}</strong></span>
            {[debt.from, debt.to].includes(userId) && (
              <button style={{...btnStyle,padding:'10px 14px',flexShrink:0}} disabled={busy} onClick={() => markPaid(debt)}>Mark as paid</button>
            )}
          </div>
          {debt.from === userId && <PayButtons to={debt.to} cents={debt.cents} currency={currency} />}
        </div>
      ))}
      {balances.length > 0 && (
        <details style={{marginTop:12,fontSize:14,color:'#666'}}>
          <summary style={{cursor:'pointer',padding:'4px 0'}}>How this was worked out</summary>
          {balances.map(b => <BalanceLines key={b.id} balance={b} currency={currency} name={b.id === userId ? 'You' : nameOf(b.id)} isYou={b.id === userId} />)}
          {debts.length > 0 && balances.length > 2 && (
            <p style={{...mutedStyle,fontSize:13,marginTop:10}}>To keep payments few, you may pay someone who didn&apos;t cover your expense. Everyone still ends up even.</p>
          )}
        </details>
      )}
      {settlements.length > 0 && (
        <>
          <h3 style={{fontSize:14,margin:'16px 0 4px'}}>Paid back</h3>
          {settlements.map(paid => (
            <div key={paid.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,fontSize:14,color:'#666'}}>
              <span>{paid.from_user === userId ? 'You' : nameOf(paid.from_user)} paid {paid.to_user === userId ? 'you' : nameOf(paid.to_user)} {formatCents(toCents(paid.amount), currency)}</span>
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

// ── COMPONENTS ──
function BalanceLines({ balance, currency, name, isYou }: { balance: Balance; currency: string; name: string; isYou: boolean }) {
  const { paid, share, sent, received, net } = balance
  const result = net > 0 ? `${isYou ? 'are' : 'is'} owed` : net < 0 ? `${isYou ? 'owe' : 'owes'}` : `${isYou ? 'are' : 'is'} even`
  const lines = [['Paid for expenses', paid], ['Share of expenses', -share], ['Paid back', sent], ['Got back', -received]] as const
  return (
    <div style={{padding:'8px 0'}}>
      <strong style={{color:'#444'}}>{name} {result}{net !== 0 && ` ${formatCents(Math.abs(net), currency)}`}</strong>
      {lines.filter(([, cents]) => cents !== 0).map(([label, cents]) => (
        <div key={label} style={{display:'flex',justifyContent:'space-between',gap:12,padding:'2px 0'}}>
          <span>{label}</span><span>{formatCents(cents, currency)}</span>
        </div>
      ))}
    </div>
  )
}

// ── HELPERS ──
function debtSentence(debt: Payback, userId: string, nameOf: Props['nameOf']) {
  if (debt.from === userId) return `You owe ${nameOf(debt.to)}`
  if (debt.to === userId) return `${nameOf(debt.from)} owes you`
  return `${nameOf(debt.from)} owes ${nameOf(debt.to)}`
}
