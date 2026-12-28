import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { Check, Field, FormEnd, Muted, Select, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { CURRENCIES, convertCents, fetchRate, isRate } from '@/lib/currency'
import { centsToText, formatCents, parseCents, splitEqually, toCents, type Expense } from '@/lib/money'
import { color, labelStyle, textStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'

// `draft` starts a new expense from an itinerary item, split among the people joining it.
type Props = { expense?: Expense; draft?: { itemId: string; name: string; people: string[] }; onClose: () => void }

// ── EXPENSE FORM ──
export default function ExpenseForm({ expense, draft, onClose }: Props) {
  const { trip, everyone, userId, reload } = useTrip()
  const { currency } = trip
  const saved = new Map(expense?.expense_splits.map(s => [s.user_id, toCents(s.amount)]))
  // Someone who deleted their account stays only in the expenses they were already part of.
  const people = everyone.filter(p => !p.former || saved.has(p.id) || expense?.paid_by === p.id)
  const wasEqual = !saved.size || isEqualSplit(Array.from(saved.values()))

  const [name, setName]         = useState(expense?.name ?? draft?.name ?? '')
  const [amount, setAmount]     = useState(expense ? centsToText(toCents(expense.original_amount ?? expense.amount)) : '')
  const [paidIn, setPaidIn]     = useState(expense?.original_currency ?? currency)
  const [rate, setRate]         = useState(expense?.exchange_rate ? String(expense.exchange_rate) : '')
  const [rateNote, setRateNote] = useState('')
  const latestPaidIn            = useRef(paidIn)
  const [payer, setPayer]       = useState(expense ? expense.paid_by ?? '' : userId)
  const [mode, setMode]         = useState<'equal' | 'exact'>(wasEqual ? 'equal' : 'exact')
  const [included, setIncluded] = useState(() => people.filter(p => saved.size ? saved.has(p.id) : !draft || draft.people.includes(p.id)).map(p => p.id))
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

  // ── SAVING ──
  const finish = async (change: PromiseLike<{ error: unknown }>, message: string) => {
    setSaving(true); setError('')
    const { error } = await change
    if (error) { console.error('Expense error:', error); setError(message); setSaving(false); return }
    await reload(); onClose()
  }

  const save = () => {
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
    finish(supabase.rpc('save_expense', {
      edit_id: expense?.id ?? null, for_trip: trip.id, expense_name: name, total: centsToText(total), payer,
      shares: shares.filter(s => s.cents > 0).map(s => ({ user_id: s.user_id, amount: centsToText(s.cents) })),
      ...(itemId && { for_item: itemId }),
      ...(foreign && { original_total: centsToText(typed), original_code: paidIn, rate }),
    }), 'This expense couldn\'t be saved. Please try again.')
  }

  const remove = () => finish(supabase.from('expenses').delete().eq('id', expense!.id), 'This expense couldn\'t be deleted. Please try again.')

  return (
    <Sheet title={expense ? 'Edit expense' : 'Add expense'} visible busy={saving} onClose={onClose}>
      <Field label="What was it for?" value={name} onChangeText={setName} maxLength={120} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
      <Select label="Currency" value={paidIn} options={CURRENCIES.map(c => ({ value: c.code, label: `${c.code} · ${c.name}` }))} onChange={changePaidIn} />
      {foreign && (
        <View style={{ marginBottom: 14 }}>
          <Field label={`1 ${paidIn} in ${currency}`} value={rate} onChangeText={text => setRate(text.trim())} keyboardType="decimal-pad" />
          {!!rateNote && <Muted small>{rateNote}</Muted>}
          {!!total && <Text style={{ ...textStyle, marginTop: 6 }}>Comes to <Text style={{ fontWeight: '700' }}>{formatCents(total, currency)}</Text></Text>}
        </View>
      )}
      <Select label="Paid by" value={payer} options={people.map(p => ({ value: p.id, label: p.id === userId ? `${p.name} (you)` : p.name }))} onChange={setPayer} />

      <Text style={labelStyle}>Split</Text>
      <Check radio label="Equally" checked={mode === 'equal'} onChange={() => setMode('equal')} />
      <Check radio label={foreign ? `Exact amounts in ${currency}` : 'Exact amounts'} checked={mode === 'exact'} onChange={() => setMode('exact')} />
      <View style={{ borderTopWidth: 1, borderColor: color.line, marginTop: 8, paddingTop: 8, marginBottom: 14 }}>
        {mode === 'equal' && people.map(p => {
          const position = inOrder.findIndex(x => x.id === p.id)
          return (
            <Check key={p.id} label={p.name} checked={position >= 0} detail={position >= 0 && equalShares.length ? formatCents(equalShares[position], currency) : undefined}
              onChange={on => setIncluded(ids => on ? [...ids, p.id] : ids.filter(id => id !== p.id))} />
          )
        })}
        {mode === 'exact' && people.map(p => (
          <Field key={p.id} label={p.name} value={exact[p.id] ?? ''} onChangeText={text => { setError(''); setExact(all => ({ ...all, [p.id]: text })) }} keyboardType="decimal-pad" placeholder="0.00" />
        ))}
        {mode === 'exact' && left !== null && (
          <Muted tone={left === 0 ? color.brandText : color.warning}>
            {left === 0 ? 'Adds up' : left > 0 ? `${formatCents(left, currency)} left to assign` : `${formatCents(-left, currency)} too much`}
          </Muted>
        )}
      </View>
      <FormEnd error={error} saving={saving} onSave={save}
        onDelete={expense && (() => confirm(`Delete "${expense.name}"?`, 'It goes for everyone. This changes who owes whom.', 'Delete', remove))} />
    </Sheet>
  )
}

// ── HELPERS ──
const isEqualSplit = (cents: number[]) => Math.max(...cents) - Math.min(...cents) <= 1
