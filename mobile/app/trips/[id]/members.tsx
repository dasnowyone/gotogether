import { Text, View } from 'react-native'
import InvitePeople from '@/components/InvitePeople'
import { Card, Muted, Page } from '@/components/ui'
import { boldStyle } from '@/lib/styles'
import { useTrip } from '@/lib/trip'

// ── SCREEN ──
export default function Members() {
  const { trip, people, userId, reload } = useTrip()
  return (
    <Page onRefresh={reload}>
      <InvitePeople />
      {people.map(person => (
        <Card key={person.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View accessible={false} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: person.color, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{person.name[0].toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={boldStyle}>{person.name}{person.id === userId && ' (you)'}</Text>
              {person.id === trip.created_by && <Muted>Organizer</Muted>}
            </View>
          </View>
        </Card>
      ))}
    </Page>
  )
}
