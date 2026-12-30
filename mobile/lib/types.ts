import type { Settlement, Expense } from '@/lib/money'
import type { TripDates } from '@/lib/dates'

// ── TYPES ──
export type Person = { id: string; name: string; color: string; former: boolean }
export type Trip = { id: string; name: string; destination: string; dates: string | null; created_by: string | null; currency: string } & TripDates
export type TravelKind = 'flight' | 'stay' | 'car'
export type Item = {
  id: string; section: string; title: string; sub: string | null
  item_date: string | null; start_time: string | null; end_time: string | null
  location: string | null; confirmation: string | null
  // Only for flights, stays and cars. The end is the arrival, check-out or drop-off.
  kind: TravelKind | null; provider: string | null; flight_number: string | null; end_date: string | null; end_location: string | null
}
export type ItemPerson = { item_id: string; user_id: string }
export type ChecklistItem = { id: string; title: string; assigned_to: string | null; done: boolean }
export type Idea = {
  id: string; title: string; meta: string | null; created_by: string | null
  vote_responses: { user_id: string; response: string }[]
}
export type TripData = {
  trip: Trip; items: Item[]; itemPeople: ItemPerson[]; checklist: ChecklistItem[]; ideas: Idea[]
  expenses: Expense[]; settlements: Settlement[]; 
  people: Person[]   // everyone on the trip now
  everyone: Person[] // also stand-ins for people who deleted their account, whose costs remain
}
