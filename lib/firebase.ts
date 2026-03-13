import { initializeApp, getApps } from 'firebase/app'
import { getMessaging, getToken, onMessage } from 'firebase/messaging'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]

export const getFirebaseMessaging = () => {
  if (typeof window === 'undefined') return null
  return getMessaging(app)
}

export const requestNotificationPermission = async () => {
  try {
    const messaging = getFirebaseMessaging()
    if (!messaging) return null
    const token = await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    })
    return token
  } catch (err) {
    console.error('Notification permission error:', err)
    return null
  }
}

export { onMessage, getFirebaseMessaging as messaging }
