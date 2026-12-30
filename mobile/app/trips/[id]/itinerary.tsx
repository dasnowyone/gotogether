import { useState } from 'react'
import { Text, View } from 'react-native'
import ExpenseForm from '@/components/ExpenseForm'
import Ideas, { IdeaForm } from '@/components/Ideas'
import ItemForm from '@/components/ItemForm'
import Travel from '@/components/Travel'
import TravelForm from '@/components/TravelForm'
import { Button, Card, Heading, LinkButton, Muted, Page } from '@/components/ui'
import { formatDay } from '@/lib/dates'
import { formatCents, toCents } from '@/lib/money'
import { boldStyle, color, rowStyle } from '@/lib/styles'
import { dayByDay, entryKey, entryPlace, entryTimes, type Entry } from '@/lib/travel'
import { useTrip } from '@/lib/trip'
import type { Idea, Item, TravelKind } from '@/lib/types'

type Open = { form: 'item'; item?: Item; idea?: Idea } | { form: 'travel'; kind: TravelKind; item?: Item } | { form: 'idea' } | { form: 'cost'; item: Item }

// ── SCREEN ──
export default function Itinerary() {
  const { trip, items, itemPeople, people, userId, expenses, reload } = useTrip()
  const [view, setView] = useState<'plan' | 'travel'>('plan')
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)

  // Nobody chosen for an item means everyone is joining.
  const joining = (item?: Item) => {
    const chosen = people.filter(p => itemPeople.some(x => x.item_id === item?.id && x.user_id === p.id))
    return chosen.length ? chosen : people
  }
  const costsOf = (item: Item) => expenses.filter(e => e.itinerary_item_id === item.id)
  const costOf = (item: Item) => costsOf(item).reduce((sum, e) => sum + toCents(e.amount), 0)
  const edit = ({ id }: Entry) => {
    const item = items.find(i => i.id === id)!
    setOpen(item.kind ? { form: 'travel', kind: item.kind, item } : { form: 'item', item })
  }
  const addCost = ({ id }: Entry) => setOpen({ form: 'cost', item: items.find(i => i.id === id)! })

  return (
    <Page onRefresh={reload}>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <Button title="Day by day" small outline={view !== 'plan'} selected={view === 'plan'} onPress={() => setView('plan')} />
        <Button title="Travel" small outline={view !== 'travel'} selected={view === 'travel'} onPress={() => setView('travel')} />
      </View>
      {view === 'travel' && (
        <Travel items={items} currency={trip.currency} names={item => joining(item).length < people.length ? joining(item).map(p => p.name).join(', ') : 'Everyone'}
          cost={costOf} onAdd={kind => setOpen({ form: 'travel', kind })} onEdit={edit} onAddCost={addCost} />
      )}
      {view === 'plan' && (
        <>
          <View style={{ ...rowStyle, marginBottom: 12 }}>
            <Button title="Add to itinerary" onPress={() => setOpen({ form: 'item' })} />
            <LinkButton title="Suggest an idea" onPress={() => setOpen({ form: 'idea' })} />
          </View>
          <Ideas onPlan={idea => setOpen({ form: 'item', idea })} />
          {!items.length && <Card><Muted>Nothing planned yet.</Muted></Card>}
          {groupByDay(dayByDay(items)).map(({ date, items: dayItems }) => (
            <View key={date ?? 'none'}>
              <Heading>{date ? formatDay(date) : 'Date not set'}</Heading>
              {dayItems.map(item => (
                <ItemCard key={entryKey(item)} item={item} currency={trip.currency} joining={joining(item).length < people.length ? joining(item).map(p => p.name) : null}
                  cost={item.ending ? 0 : costOf(item)} onEdit={() => edit(item)} onAddCost={() => addCost(item)} />
              ))}
            </View>
          ))}
        </>
      )}

      {open?.form === 'item' && (
        <ItemForm item={open.item} idea={open.idea} joining={joining(open.item).map(p => p.id)} hasCosts={!!open.item && costsOf(open.item).length > 0} onClose={close} />
      )}
      {open?.form === 'travel' && (
        // People often fly separately, so a new flight starts with just you.
        <TravelForm kind={open.kind} item={open.item} joining={open.kind === 'flight' && !open.item ? [userId] : joining(open.item).map(p => p.id)}
          hasCosts={!!open.item && costsOf(open.item).length > 0} onClose={close} />
      )}
      {open?.form === 'idea' && <IdeaForm onClose={close} />}
      {open?.form === 'cost' && <ExpenseForm draft={{ itemId: open.item.id, name: open.item.title, people: joining(open.item).map(p => p.id) }} onClose={close} />}
    </Page>
  )
}

// ── COMPONENTS ──
function ItemCard({ item, currency, joining, cost, onEdit, onAddCost }: {
  item: Entry; currency: string; joining: string[] | null; cost: number; onEdit: () => void; onAddCost: () => void
}) {
  const time = entryTimes(item)
  const place = entryPlace(item)
  return (
    <Card>
      {!!time && <Text style={{ color: color.brandText, fontSize: 13, fontWeight: '600', marginBottom: 4 }}>{time}</Text>}
      <Text style={boldStyle}>{item.title}</Text>
      {!!place && <Muted>{place}</Muted>}
      {!!item.sub && <Muted>{item.sub}</Muted>}
      {!!item.confirmation && <Muted>Confirmation: {item.confirmation}</Muted>}
      {joining && <Muted>Joining: {joining.join(', ')}</Muted>}
      {cost > 0 && <Muted>Cost: {formatCents(cost, currency)}</Muted>}
      <View style={{ flexDirection: 'row', gap: 24, marginTop: 4 }}>
        <LinkButton title="Edit" label={`Edit ${item.title}`} onPress={onEdit} />
        {!item.ending && <LinkButton title="Add cost" label={`Add cost for ${item.title}`} onPress={onAddCost} />}
      </View>
    </Card>
  )
}

// ── HELPERS ──
// Items arrive sorted, with undated ones last.
function groupByDay(items: Entry[]) {
  const days: { date: string | null; items: Entry[] }[] = []
  for (const item of items) {
    const day = days.find(d => d.date === item.item_date)
    if (day) day.items.push(item)
    else days.push({ date: item.item_date, items: [item] })
  }
  return days
}
