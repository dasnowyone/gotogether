import { useState } from 'react'
import { Text, View } from 'react-native'
import PayButtons from '@/components/PayButtons'
import { Button, Card, ErrorText, Heading, LinkButton, Muted } from '@/components/ui'
import { centsToText, formatCents, getBalances, getPaybacks, toCents, type Balance, type Payback } from '@/lib/money'
import { boldStyle, color, rowStyle, textStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'

// ── WHO OWES WHOM ──
export default function Balances() {
  const { trip, expenses, settlements, userId, nameOf, reload } = useTrip()
  const [busy, setBusy]       = useState(false)
  const [error, setError]     = useState('')
  const [showMath, setMath]   = useState(false)
  if (!expenses.length && !settlements.length) return null

  const balances = getBalances(expenses, settlements)
  const debts = getPaybacks(balances)
  const netOf = (id: string) => centsToText(balances.find(b => b.id === id)?.net ?? 0)
  const money = (cents: number) => formatCents(cents, trip.currency)

  const markPaid = async (debt: Payback) => {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('record_payback', {
      for_trip: trip.id, debtor: debt.from, creditor: debt.to, payback: centsToText(debt.cents),
      debtor_balance: netOf(debt.from), creditor_balance: netOf(debt.to),
    })
    if (error) {
      console.error('Mark paid error:', error)
      setError(error.message === 'The amount owed has changed'
        ? 'The amount owed just changed. Check the new amount and try again.' : 'This couldn\'t be marked as paid. Please try again.')
    }
    await reload()
    setBusy(false)
  }

  const undo = async (id: string) => {
    setBusy(true); setError('')
    const { error } = await supabase.from('settlements').delete().eq('id', id)
    if (error) { console.error('Undo error:', error); setError('This couldn\'t be undone. Please try again.') }
    await reload()
    setBusy(false)
  }

  const sentence = ({ from, to }: Payback) =>
    from === userId ? `You owe ${nameOf(to)}` : to === userId ? `${nameOf(from)} owes you` : `${nameOf(from)} owes ${nameOf(to)}`

  return (
    <Card>
      <Heading first>Who owes whom</Heading>
      <ErrorText>{error}</ErrorText>
      {!debts.length && <Muted>Everyone is settled up.</Muted>}
      {debts.map(debt => (
        <View key={debt.from + debt.to} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: color.line }}>
          <View style={rowStyle}>
            <Text style={{ ...textStyle, flex: 1 }}>{sentence(debt)} <Text style={{ fontWeight: '700' }}>{money(debt.cents)}</Text></Text>
            {[debt.from, debt.to].includes(userId) && <Button title="Mark as paid" small disabled={busy} onPress={() => markPaid(debt)} />}
          </View>
          {debt.from === userId && <PayButtons to={debt.to} cents={debt.cents} currency={trip.currency} />}
        </View>
      ))}
      {balances.length > 0 && <LinkButton title={showMath ? 'Hide how this was worked out' : 'How this was worked out'} onPress={() => setMath(!showMath)} />}
      {showMath && (
        <>
          {balances.map(b => <BalanceLines key={b.id} balance={b} money={money} name={nameOf(b.id)} isYou={b.id === userId} />)}
          {debts.length > 0 && balances.length > 2 && <Muted small>To keep payments few, you may pay someone who didn&apos;t cover your expense. Everyone still ends up even.</Muted>}
        </>
      )}
      {settlements.length > 0 && <Heading>Paid back</Heading>}
      {settlements.map(paid => (
        <View key={paid.id} style={{ ...rowStyle, minHeight: 40 }}>
          <View style={{ flex: 1 }}><Muted>{paid.from_user === userId ? 'You' : nameOf(paid.from_user)} paid {paid.to_user === userId ? 'you' : nameOf(paid.to_user)} {money(toCents(paid.amount))}</Muted></View>
          {[paid.from_user, paid.to_user].includes(userId) && <LinkButton title="Undo" disabled={busy} onPress={() => undo(paid.id)} />}
        </View>
      ))}
      <Muted small>GoTogether only keeps track. Pay each other however you like.</Muted>
    </Card>
  )
}

// ── COMPONENTS ──
function BalanceLines({ balance, money, name, isYou }: { balance: Balance; money: (cents: number) => string; name: string; isYou: boolean }) {
  const { paid, share, sent, received, net } = balance
  const verb = net > 0 ? (isYou ? 'are owed' : 'is owed') : net < 0 ? (isYou ? 'owe' : 'owes') : (isYou ? 'are even' : 'is even')
  const lines = [['Paid for expenses', paid], ['Share of expenses', -share], ['Paid back', sent], ['Got back', -received]] as const
  return (
    <View style={{ paddingVertical: 8 }}>
      <Text style={{ ...boldStyle, fontSize: 14 }}>{isYou ? 'You' : name} {verb}{net !== 0 && ` ${money(Math.abs(net))}`}</Text>
      {lines.filter(([, cents]) => cents !== 0).map(([label, cents]) => (
        <View key={label} style={rowStyle}><Muted>{label}</Muted><Muted>{money(cents)}</Muted></View>
      ))}
    </View>
  )
}
