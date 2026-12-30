import { Text, View } from 'react-native'
import { Card, Heading, LinkButton, Muted } from '@/components/ui'
import { formatCents } from '@/lib/money'
import { boldStyle, rowStyle } from '@/lib/styles'
import { KINDS, TRAVEL, entryPlace, formatWhen } from '@/lib/travel'
import type { Item, TravelKind } from '@/lib/types'

type Props = {
  items: Item[]; currency: string; names: (item: Item) => string; cost: (item: Item) => number
  onAdd: (kind: TravelKind) => void; onEdit: (item: Item) => void; onAddCost: (item: Item) => void
}

// ── FLIGHTS, STAYS AND CARS ──
export default function Travel({ items, onAdd, ...card }: Props) {
  return KINDS.map(kind => {
    const booked = items.filter(i => i.kind === kind)
    return (
      <View key={kind}>
        <View style={rowStyle}>
          <Heading>{TRAVEL[kind].heading}</Heading>
          <LinkButton title={TRAVEL[kind].add} onPress={() => onAdd(kind)} />
        </View>
        {!booked.length && <Card><Muted>{TRAVEL[kind].empty}</Muted></Card>}
        {booked.map(item => <TravelCard key={item.id} item={item} kind={kind} {...card} />)}
      </View>
    )
  })
}

// ── COMPONENTS ──
function TravelCard({ item, kind, currency, names, cost, onEdit, onAddCost }: { item: Item; kind: TravelKind } & Omit<Props, 'items' | 'onAdd'>) {
  const words = TRAVEL[kind]
  const place = entryPlace(item)
  const starts = formatWhen(item.item_date, item.start_time)
  const ends = formatWhen(item.end_date, item.end_time)
  return (
    <Card>
      <Text style={boldStyle}>{item.title}</Text>
      {!!place && <Muted>{place}</Muted>}
      <Muted>{words.start}: {starts || 'Not set'}</Muted>
      {!!ends && <Muted>{words.end}: {ends}</Muted>}
      {kind === 'car' && !!item.end_location && <Muted>Drop off at {item.end_location}</Muted>}
      {!!item.sub && <Muted>{item.sub}</Muted>}
      {!!item.confirmation && <Muted>Confirmation: {item.confirmation}</Muted>}
      <Muted>For: {names(item)}</Muted>
      {cost(item) > 0 && <Muted>Cost: {formatCents(cost(item), currency)}</Muted>}
      <View style={{ flexDirection: 'row', gap: 24, marginTop: 4 }}>
        <LinkButton title="Edit" label={`Edit ${item.title}`} onPress={() => onEdit(item)} />
        <LinkButton title="Add cost" label={`Add cost for ${item.title}`} onPress={() => onAddCost(item)} />
      </View>
    </Card>
  )
}
