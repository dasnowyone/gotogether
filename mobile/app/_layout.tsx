import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SessionProvider, useSession } from '@/lib/session'
import { color } from '@/lib/styles'

SplashScreen.preventAutoHideAsync()

// A trip opened from a link still has the trips list to go back to.
export const unstable_settings = { initialRouteName: 'index' }

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Screens />
      </SessionProvider>
    </SafeAreaProvider>
  )
}

// ── SCREENS ──
// Signed-out people can only reach sign in and sign up.
function Screens() {
  const session = useSession()
  useEffect(() => { if (session !== undefined) SplashScreen.hideAsync() }, [session])
  if (session === undefined) return null

  return (
    <Stack screenOptions={{ headerTintColor: color.brandText, headerTitleStyle: { color: color.text }, headerStyle: { backgroundColor: color.page }, headerShadowVisible: false, contentStyle: { backgroundColor: color.page } }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="index" options={{ title: 'Trips' }} />
        <Stack.Screen name="updates" options={{ title: 'Updates' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
        <Stack.Screen name="trips/[id]" options={{ title: '' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  )
}
