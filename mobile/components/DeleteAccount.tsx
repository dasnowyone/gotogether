import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Button, ErrorText, Heading, Muted, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { formatCents, getBalances, type Expense, type Settlement } from '@/lib/money'
import { useUserId } from '@/lib/session'
import { color } from '@/lib/styles'
import { supabase } from '@/lib/supabase'

type TripMoney = { id: string; name: string; currency: string; expenses: Expense[]; settlements: Settlement[] }

// ── DELETE ACCOUNT ──
export default function DeleteAccount({ onClose }: { onClose: () => void }) {
  const userId = useUserId()
  const [open, setOpen]   = useState<string[] | null>(null) // trips where money is still owed, null until checked
  const [error, setError] = useState('')
  const [busy, setBusy]   = useState(false)

  useEffect(() => {
    let active = true
    supabase.from('trips').select('id, name, currency, expenses(*, expense_splits(user_id, amount)), settlements(id, from_user, to_user, amount, created_at)').returns<TripMoney[]>()
      .then(({ data, error }) => {
        if (!active) return
        if (error) { console.error('Balance check error:', error); setError('We couldn\'t check whether you still owe or are owed money.'); setOpen([]); return }
        setOpen(data.flatMap(trip => {
          const net = getBalances(trip.expenses, trip.settlements).find(b => b.id === userId)?.net ?? 0
          return net ? [`${trip.name}: you ${net > 0 ? 'are owed' : 'owe'} ${formatCents(Math.abs(net), trip.currency)}`] : []
        }))
      })
    return () => { active = false }
  }, [userId])

  const remove = async () => {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('delete_my_account')
    if (error) { console.error('Delete account error:', error); setError('Your account couldn\'t be deleted. Please try again.'); setBusy(false); return }
    await supabase.auth.signOut({ scope: 'local' })
  }

  return (
    <Sheet title="Delete account" visible onClose={onClose} busy={busy}>
      <Muted tone={color.text}>This deletes your sign-in, name, email and payment usernames. It can&apos;t be undone.</Muted>
      <Heading>What happens to your trips</Heading>
      <Muted>Trips with nobody else in them are deleted.</Muted>
      <Muted>Shared trips stay for the others. If you&apos;re the organizer, whoever joined first takes over.</Muted>
      <Muted>Costs you were part of stay, shown as &quot;Former member&quot;. Updates already sent to others may still show your name.</Muted>
      {!!open?.length && (
        <>
          <Heading>Not settled yet</Heading>
          {open.map(line => <Muted key={line} tone={color.warning}>{line}</Muted>)}
        </>
      )}
      <View style={{ height: 18 }} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? 'Deleting...' : 'Delete my account'} disabled={busy || open === null}
        onPress={() => confirm('Delete your account?', 'This can\'t be undone.', 'Delete', remove)} />
    </Sheet>
  )
}
