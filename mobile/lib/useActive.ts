import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

// Runs something each time someone comes back to the app.
export function useActive(run: () => void) {
  const latest = useRef(run)
  useEffect(() => { latest.current = run })
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') latest.current() })
    return () => sub.remove()
  }, [])
}

// The current time, refreshed every half minute and whenever someone comes back to the app.
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  useActive(() => setNow(new Date()))
  return now
}
