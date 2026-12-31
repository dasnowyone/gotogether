import { Linking, Text, View } from 'react-native'
import { Button, LinkButton, Muted } from '@/components/ui'
import { formatTime } from '@/lib/dates'
import { color, labelStyle } from '@/lib/styles'
import type { useFlightLookup } from '@/lib/useFlightLookup'

// ── FLIGHT LOOKUP ──
// Under the flight number and date: what the lookup is doing, and which leg to use when a number covers several.
export default function FlightLookup({ looking, message, choices, filled, choose }: ReturnType<typeof useFlightLookup>) {
  if (!looking && !message && !choices.length && !filled) return null
  return (
    <View accessibilityLiveRegion="polite" style={{ marginBottom: 14 }}>
      {looking && <Muted small>Looking up your flight...</Muted>}
      {!!message && <Muted small tone={color.warning}>{message}</Muted>}
      {!!choices.length && (
        <View style={{ gap: 8 }}>
          <Text style={labelStyle}>This number covers more than one flight. Which one is yours?</Text>
          {choices.map((f, i) => (
            <Button key={i} title={`${f.from || 'Unknown'} → ${f.to || 'Unknown'}${f.departs.time ? `, ${formatTime(f.departs.time)}` : ''}`} outline small onPress={() => choose(f)} />
          ))}
        </View>
      )}
      {(filled || !!choices.length) && (
        <LinkButton title="Flight details from AeroDataBox" onPress={() => { Linking.openURL('https://aerodatabox.com').catch(() => {}) }} />
      )}
    </View>
  )
}
