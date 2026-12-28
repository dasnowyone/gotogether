import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Card, Field, FormEnd, LinkButton, Muted, Sheet } from '@/components/ui'
import { centsToText, formatCents, parseCents, toCents } from '@/lib/money'
import { boldStyle, color, rowStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'

// ── YOUR BUDGET ──
// Your own budget for the trip. The database shows it to nobody else.
export default function Budget() {
  const { trip, expenses, userId } = useTrip()
  const { id: tripId, currency } = trip
  const [budget, setBudget] = useState<number | null>() // in cents, undefined until loaded
  const [open, setOpen]     = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('trip_budgets').select('amount, currency')
      .eq('trip_id', tripId).eq('user_id', userId).maybeSingle<{ amount: number; currency: string }>()
    if (error) { console.error('Budget error:', error); return }
    // A budget set before the trip's currency changed no longer applies.
    setBudget(data && data.currency === currency ? toCents(data.amount) : null)
  }, [tripId, userId, currency])
  useEffect(() => { load() }, [load])

  if (budget === undefined) return null
  const form = open && <BudgetForm budget={budget} onSaved={load} onClose={() => setOpen(false)} />
  if (budget === null) return <><LinkButton title="Set your budget" onPress={() => setOpen(true)} />{form}</>

  const spent = expenses.flatMap(e => e.expense_splits).filter(s => s.user_id === userId).reduce((sum, s) => sum + toCents(s.amount), 0)
  const left = budget - spent
  return (
    <Card>
      <View style={rowStyle}>
        <Text accessibilityRole="header" style={boldStyle}>Your budget</Text>
        <LinkButton title="Edit" label="Edit your budget" onPress={() => setOpen(true)} />
      </View>
      <Text style={{ ...boldStyle, fontSize: 19, marginBottom: 10, color: left < 0 ? color.error : color.text }}>
        {left < 0 ? `${formatCents(-left, currency)} over` : `${formatCents(left, currency)} left`}
      </Text>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: color.line, overflow: 'hidden' }}>
        <View style={{ height: 8, width: `${Math.min(100, spent / budget * 100)}%`, backgroundColor: left < 0 ? color.error : color.brand }} />
      </View>
      <Muted>Your share so far is {formatCents(spent, currency)} of {formatCents(budget, currency)}. Only you can see this.</Muted>
      {form}
    </Card>
  )
}

// ── COMPONENTS ──
function BudgetForm({ budget, onSaved, onClose }: { budget: number | null; onSaved: () => Promise<void>; onClose: () => void }) {
  const { trip, userId } = useTrip()
  const [amount, setAmount] = useState(budget ? centsToText(budget) : '')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)

  const finish = async (change: PromiseLike<{ error: unknown }>, message: string) => {
    setSaving(true); setError('')
    const { error } = await change
    if (error) { console.error('Save budget error:', error); setError(message); setSaving(false); return }
    await onSaved(); onClose()
  }
  const save = () => {
    const cents = parseCents(amount)
    if (!cents) { setError('Enter an amount, such as 500.'); return }
    finish(supabase.from('trip_budgets').upsert({ trip_id: trip.id, user_id: userId, amount: centsToText(cents), currency: trip.currency }), 'Your budget couldn\'t be saved. Please try again.')
  }
  const remove = () =>
    finish(supabase.from('trip_budgets').delete().eq('trip_id', trip.id).eq('user_id', userId), 'Your budget couldn\'t be removed. Please try again.')

  return (
    <Sheet title="Your budget" visible busy={saving} onClose={onClose}>
      <Field label={`Your budget in ${trip.currency}`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
      <Muted>Only you can see this.</Muted>
      <View style={{ height: 14 }} />
      <FormEnd error={error} saving={saving} onSave={save} onDelete={budget === null ? undefined : remove} deleteTitle="Remove budget" />
    </Sheet>
  )
}
