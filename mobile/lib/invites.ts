import AsyncStorage from '@react-native-async-storage/async-storage'

// ── INVITES ──
const WAITING = 'waiting-invite'
const PAGE = process.env.EXPO_PUBLIC_INVITE_PAGE

export function inviteMessage(tripName: string, code: string) {
  return PAGE
    ? `Join "${tripName}" on GoTogether: ${PAGE}?token=${code}\n\nThis works for 7 days.`
    : `Join "${tripName}" on GoTogether. In the app, tap Join a trip and paste this message.\n\nInvite code: ${code}\n\nThis works for 7 days.`
}

// Finds the code in whatever was pasted: the code, a link or the whole message.
export const findCode = (text: string) =>
  text.match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0].toLowerCase() ?? null

// Remembers an invite while someone signs in or signs up.
export const keepInvite = (code: string) => AsyncStorage.setItem(WAITING, code)
export async function takeInvite() {
  const code = await AsyncStorage.getItem(WAITING)
  if (code) await AsyncStorage.removeItem(WAITING)
  return code
}
