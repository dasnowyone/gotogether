import { Alert } from 'react-native'

// ── CONFIRM ──
// The phone's own "are you sure?" message. Runs `action` only if they agree.
export function confirm(title: string, message: string, button: string, action: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: button, style: 'destructive', onPress: action },
  ])
}
