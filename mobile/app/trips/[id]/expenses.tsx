import { useState } from 'react'
import { Text, View } from 'react-native'
import Balances from '@/components/Balances'
import Budget from '@/components/Budget'
import ExpenseForm from '@/components/ExpenseForm'
import { Button, Card, ErrorText, LinkButton, Muted, Page, Select } from '@/components/ui'
import { TRIP_CURRENCIES } from '@/lib/currency'
import { formatCents, toCents, type Expense } from '@/lib/money'
import { boldStyle, color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'

// ── SCREEN ──
export default function Expenses() {
  const { trip, expenses, settlements, isOrganizer, reload } = useTrip()
  const [editing, setEditing] = useState<Expense | 'new' | null>(null)
  return (
    <Page onRefresh={reload}>
      <Balances />
      <Budget key={trip.currency} />
      <View style={{ marginVertical: 12 }}><Button title="Add expense" onPress={() => setEditing('new')} /></View>
      {!expenses.length && (
        <Card>
          <Muted>No expenses yet.</Muted>
          {isOrganizer && !settlements.length && <TripCurrency />}
        </Card>
      )}
      {expenses.map(expense => <ExpenseCard key={expense.id} expense={expense} onEdit={() => setEditing(expense)} />)}
      {editing && <ExpenseForm expense={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Page>
  )
}

// ── COMPONENTS ──
function ExpenseCard({ expense, onEdit }: { expense: Expense; onEdit: () => void }) {
  const { trip, items, userId, isOrganizer, nameOf } = useTrip()
  const item = items.find(i => i.id === expense.itinerary_item_id)
  const payer = expense.paid_by === userId ? 'you' : expense.paid_by ? nameOf(expense.paid_by) : expense.paid_by_name || 'someone'
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
        <View style={{ flex: 1 }}>
          <Text style={boldStyle}>{expense.name}</Text>
          <Muted>Paid by {payer}</Muted>
          {item && <Muted small>For: {item.title}</Muted>}
          {expense.expense_splits.map(share => (
            <Muted small key={share.user_id}>{share.user_id === userId ? 'Your share' : nameOf(share.user_id)}: {formatCents(toCents(share.amount), trip.currency)}</Muted>
          ))}
          {!expense.expense_splits.length && <Muted tone={color.warning}>Not split yet</Muted>}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={boldStyle}>{formatCents(toCents(expense.amount), trip.currency)}</Text>
          {expense.original_currency && (
            <>
              <Muted small>{formatCents(toCents(expense.original_amount!), expense.original_currency)}</Muted>
              <Muted small>1 {expense.original_currency} = {expense.exchange_rate} {trip.currency}</Muted>
            </>
          )}
          {(isOrganizer || [expense.created_by, expense.paid_by].includes(userId)) && <LinkButton title="Edit" label={`Edit ${expense.name}`} onPress={onEdit} />}
        </View>
      </View>
    </Card>
  )
}

// Shown to the organizer until the first expense. After that the currency is fixed.
function TripCurrency() {
  const { trip, reload } = useTrip()
  const [error, setError] = useState('')
  const change = async (currency: string) => {
    setError('')
    const { error } = await supabase.from('trips').update({ currency }).eq('id', trip.id)
    if (error) { console.error('Trip currency error:', error); setError('The currency couldn\'t be changed. Please try again.') }
    await reload()
  }
  return (
    <View style={{ marginTop: 14 }}>
      <Select label="Trip currency" value={trip.currency} options={TRIP_CURRENCIES.map(c => ({ value: c.code, label: `${c.code} · ${c.name}` }))} onChange={change} />
      <Muted small>Totals and debts use this. You can&apos;t change it after the first expense.</Muted>
      <ErrorText>{error}</ErrorText>
    </View>
  )
}
