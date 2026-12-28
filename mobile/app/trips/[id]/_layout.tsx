import Ionicons from '@expo/vector-icons/Ionicons'
import { Stack, Tabs, useLocalSearchParams } from 'expo-router'
import type { ComponentProps } from 'react'
import { Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Card, Muted, Page } from '@/components/ui'
import { boldStyle, color } from '@/lib/styles'
import { TripProvider } from '@/lib/trip'

type IconName = ComponentProps<typeof Ionicons>['name']
const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'sunny-outline' },
  { name: 'itinerary', title: 'Itinerary', icon: 'calendar-outline' },
  { name: 'expenses', title: 'Expenses', icon: 'wallet-outline' },
  { name: 'checklist', title: 'Checklist', icon: 'checkbox-outline' },
  { name: 'members', title: 'Members', icon: 'people-outline' },
]

// ── ONE TRIP ──
export default function TripLayout() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { bottom } = useSafeAreaInsets()
  return (
    <TripProvider key={id} id={id}>
      {(status, name) => (
        <>
          <Stack.Screen options={{ title: name }} />
          {status === 'loading' && <Page><Muted>Loading...</Muted></Page>}
          {status === 'error' && <Page><Muted tone={color.error}>This trip couldn&apos;t be loaded. Go back and open it again.</Muted></Page>}
          {status === 'missing' && (
            <Page><Card><Text style={boldStyle}>Trip not found</Text><Muted>It may have been deleted, or you may not be a member of it.</Muted></Card></Page>
          )}
          {status === 'ready' && (
            <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: color.brandText, tabBarInactiveTintColor: color.muted, tabBarLabelStyle: { fontSize: 11, lineHeight: 16, flexShrink: 0 },
              tabBarStyle: { height: 64 + bottom, paddingBottom: bottom + 6, paddingTop: 4 } }}>
              {TABS.map(tab => (
                <Tabs.Screen key={tab.name} name={tab.name}
                  options={{ title: tab.title, tabBarIcon: ({ color: tint, size }) => <Ionicons name={tab.icon} color={tint as string} size={size} /> }} />
              ))}
            </Tabs>
          )}
        </>
      )}
    </TripProvider>
  )
}
