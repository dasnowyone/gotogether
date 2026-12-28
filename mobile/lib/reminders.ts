import { supabase } from '@/lib/supabase'
import { toDay } from '@/lib/dates'

// ── REMINDERS ──
// Adds this morning's or this evening's reminder to your updates, if there's one due. Safe to call any number of times.
export async function addReminders() {
  const now = new Date()
  const { error } = await supabase.rpc('add_my_reminders', { local_time: `${toDay(now)}T${now.toTimeString().slice(0, 8)}` })
  if (error) console.error('Reminders error:', error)
}
