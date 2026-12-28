import { useState } from 'react'
import { Text, View } from 'react-native'
import ExpenseForm from '@/components/ExpenseForm'
import Ideas, { IdeaForm } from '@/components/Ideas'
import ItemForm from '@/components/ItemForm'
import { Button, Card, Heading, LinkButton, Muted, Page } from '@/components/ui'
import { formatDay, formatTimes } from '@/lib/dates'
import { formatCents, toCents } from '@/lib/money'
import { boldStyle, color, rowStyle } from '@/lib/styles'
import { useTrip } from '@/lib/trip'
import type { Idea, Item } from '@/lib/types'

type Open = { form: 'item'; item?: Item; idea?: Idea } | { form: 'idea' } | { form: 'cost'; item: Item }

// ── SCREEN ──
export default function Itinerary() {
  const { trip, items, itemPeople, people, expenses, reload } = useTrip()
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)

  // Nobody chosen for an item means everyone is joining.
  const joining = (item?: Item) => {
    const chosen = people.filter(p => itemPeople.some(x => x.item_id === item?.id && x.user_id === p.id))
    return chosen.length ? chosen : people
  }
  const costsOf = (item: Item) => expenses.filter(e => e.itinerary_item_id === item.id)

  return (
    <Page onRefresh={reload}>
      <View style={{ ...rowStyle, marginBottom: 12 }}>
        <Button title="Add to itinerary" onPress={() => setOpen({ form: 'item' })} />
        <LinkButton title="Suggest an idea" onPress={() => setOpen({ form: 'idea' })} />
      </View>
      <Ideas onPlan={idea => setOpen({ form: 'item', idea })} />
      {!items.length && <Card><Muted>Nothing planned yet.</Muted></Card>}
      {groupByDay(items).map(({ date, items: dayItems }) => (
        <View key={date ?? 'none'}>
          <Heading>{date ? formatDay(date) : 'Date not set'}</Heading>
          {dayItems.map(item => (
            <ItemCard key={item.id} item={item} currency={trip.currency} joining={joining(item).length < people.length ? joining(item).map(p => p.name) : null}
              cost={costsOf(item).reduce((sum, e) => sum + toCents(e.amount), 0)} onEdit={() => setOpen({ form: 'item', item })} onAddCost={() => setOpen({ form: 'cost', item })} />
          ))}
        </View>
      ))}

      {open?.form === 'item' && (
        <ItemForm item={open.item} idea={open.idea} joining={joining(open.item).map(p => p.id)} hasCosts={!!open.item && costsOf(open.item).length > 0} onClose={close} />
      )}
      {open?.form === 'idea' && <IdeaForm onClose={close} />}
      {open?.form === 'cost' && <ExpenseForm draft={{ itemId: open.item.id, name: open.item.title, people: joining(open.item).map(p => p.id) }} onClose={close} />}
    </Page>
  )
}

// ── COMPONENTS ──
function ItemCard({ item, currency, joining, cost, onEdit, onAddCost }: {
  item: Item; currency: string; joining: string[] | null; cost: number; onEdit: () => void; onAddCost: () => void
}) {
  const time = formatTimes(item)
  return (
    <Card>
      {!!time && <Text style={{ color: color.brandText, fontSize: 13, fontWeight: '600', marginBottom: 4 }}>{time}</Text>}
      <Text style={boldStyle}>{item.title}</Text>
      {!!item.location && <Muted>{item.location}</Muted>}
      {!!item.sub && <Muted>{item.sub}</Muted>}
      {!!item.confirmation && <Muted>Confirmation: {item.confirmation}</Muted>}
      {joining && <Muted>Joining: {joining.join(', ')}</Muted>}
      {cost > 0 && <Muted>Cost: {formatCents(cost, currency)}</Muted>}
      <View style={{ flexDirection: 'row', gap: 24, marginTop: 4 }}>
        <LinkButton title="Edit" label={`Edit ${item.title}`} onPress={onEdit} />
        <LinkButton title="Add cost" label={`Add cost for ${item.title}`} onPress={onAddCost} />
      </View>
    </Card>
  )
}

// ── HELPERS ──
// Items arrive sorted from the database, with undated ones last.
function groupByDay(items: Item[]) {
  const days: { date: string | null; items: Item[] }[] = []
  for (const item of items) {
    const day = days.find(d => d.date === item.item_date)
    if (day) day.items.push(item)
    else days.push({ date: item.item_date, items: [item] })
  }
  return days
}
