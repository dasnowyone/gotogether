import type { ReactNode } from 'react'
import { Platform, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Card, Page } from '@/components/ui'
import { color, mutedStyle } from '@/lib/styles'

// ── COMPONENTS ──
export function Logo({ size = 34 }: { size?: number }) {
  const font = Platform.select({ ios: 'Georgia', default: 'serif' })
  return (
    <Text accessibilityLabel="GoTogether" style={{ fontFamily: font, fontSize: size, color: color.text }}>
      Go<Text style={{ color: color.brand, fontStyle: 'italic' }}>Together</Text>
    </Text>
  )
}

// The frame around sign in and sign up.
export default function AuthPage({ intro, children }: { intro: string; children: ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.page }}>
      <Page>
        <View style={{ marginTop: 48, marginBottom: 24 }}>
          <Logo />
          <Text style={{ ...mutedStyle, fontSize: 15 }}>{intro}</Text>
        </View>
        <Card>{children}</Card>
      </Page>
    </SafeAreaView>
  )
}
