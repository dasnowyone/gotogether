import { useState } from 'react'
import { View } from 'react-native'
import DateField from '@/components/DateField'
import FlightLookup from '@/components/FlightLookup'
import Joining from '@/components/Joining'
import { Field, FormEnd, Muted, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { color } from '@/lib/styles'
import { TRAVEL, checkTravelDates, travelTitle } from '@/lib/travel'
import { useTrip } from '@/lib/trip'
import type { Item, TravelKind } from '@/lib/types'
import { useFlightLookup } from '@/lib/useFlightLookup'
import { useItemForm } from '@/lib/useItemForm'

const NAME = { flight: 'Airline', stay: 'Hotel or rental name', car: 'Rental company' }
const PLACE = { flight: 'From', stay: 'Address', car: 'Pick-up location' }

// ── FLIGHT, STAY OR RENTAL CAR FORM ──
export default function TravelForm({ kind, item, joining, hasCosts, onClose }: { kind: TravelKind; item?: Item; joining: string[]; hasCosts: boolean; onClose: () => void }) {
  const { trip, reload } = useTrip()
  const [name, setName]                 = useState((kind === 'stay' ? item?.title : item?.provider) ?? '')
  const [flightNumber, setFlightNumber] = useState(item?.flight_number ?? '')
  const [place, setPlace]               = useState(item?.location ?? '')
  const [endPlace, setEndPlace]         = useState(item?.end_location ?? '')
  const [date, setDate]                 = useState(item?.item_date ?? '')
  const [time, setTime]                 = useState(item?.start_time?.slice(0, 5) ?? '')
  const [endDate, setEndDate]           = useState(item?.end_date ?? '')
  const [endTime, setEndTime]           = useState(item?.end_time?.slice(0, 5) ?? '')
  const [confirmation, setConfirmation] = useState(item?.confirmation ?? '')
  const [notes, setNotes]               = useState(item?.sub ?? '')
  const [picking, setPicking]           = useState(false) // the departure calendar is open
  const { going, setGoing, error, setError, saving, save, remove } = useItemForm({ item, joining, onClose })
  const words = TRAVEL[kind]
  const flight = kind === 'flight'
  // Most flights land the day they leave, so that's assumed until someone picks another day.
  const lands = endDate || (flight ? date : '')

  const lookup = useFlightLookup({
    number: flight ? flightNumber : '', date, paused: picking, boxes: {
      airline: { label: 'Airline', value: name, set: setName }, from: { label: 'From', value: place, set: setPlace }, to: { label: 'To', value: endPlace, set: setEndPlace },
      startTime: { label: 'Departure time', value: time, set: setTime }, endDate: { label: 'Arrival date', value: endDate, set: setEndDate }, endTime: { label: 'Arrival time', value: endTime, set: setEndTime },
    },
  })

  const submit = () => {
    const [who, number, to] = [name.trim(), flightNumber.trim().toUpperCase(), endPlace.trim()]
    if (flight ? !to : !who) { setError(flight ? 'Add where the flight is going.' : `Add the ${NAME[kind].toLowerCase()}.`); return }
    const problem = checkTravelDates(kind, date, lands)
    if (problem) { setError(problem); return }
    save({
      kind, title: travelTitle(kind, who, number, to), provider: kind === 'stay' ? null : who || null, flight_number: number || null,
      item_date: date || null, start_time: time || null, end_date: lands || null, end_time: endTime || null,
      location: place.trim() || null, end_location: to || null, confirmation: confirmation.trim() || null, sub: notes.trim() || null,
    })
  }

  // A flight's date sits by its number, as the two together find the flight.
  const startDate = <DateField label={`${words.start} date`} mode="date" value={date} from={trip.start_date ?? undefined} onChange={setDate} onOpen={setPicking} />
  return (
    <Sheet title={item ? words.edit : words.add} visible busy={saving} onClose={() => { onClose(); reload() }}>
      {flight && <Field label="Flight number" value={flightNumber} onChangeText={setFlightNumber} maxLength={12} autoCapitalize="characters" autoCorrect={false} />}
      {flight && startDate}
      {flight && <FlightLookup {...lookup} />}
      <Field label={NAME[kind]} value={name} onChangeText={setName} maxLength={100} />
      <Field label={PLACE[kind]} value={place} onChangeText={setPlace} maxLength={200} />
      {flight && <Field label="To" value={endPlace} onChangeText={setEndPlace} maxLength={200} />}
      {!flight && startDate}
      <DateField label={`${words.start} time`} mode="time" value={time} onChange={setTime} />
      <DateField label={`${words.end} date`} mode="date" value={lands} from={date || trip.end_date || undefined} onChange={setEndDate} />
      <DateField label={`${words.end} time`} mode="time" value={endTime} onChange={setEndTime} />
      {flight && (
        <View style={{ marginBottom: 14 }}>
          <Muted small>Use the local time at each airport.</Muted>
          {!!date && lands === date && !!time && !!endTime && endTime <= time && (
            <Muted small tone={color.warning}>This lands before it leaves. If it lands the next day, change the arrival date.</Muted>
          )}
        </View>
      )}
      {kind === 'car' && <Field label="Drop-off location, if different" value={endPlace} onChangeText={setEndPlace} maxLength={200} />}
      <Field label="Confirmation number" value={confirmation} onChangeText={setConfirmation} maxLength={60} autoCapitalize="characters" autoCorrect={false} />
      <Field label="Notes" value={notes} onChangeText={setNotes} maxLength={1000} multiline />
      <Joining label={words.people} going={going} onChange={setGoing} hasCosts={hasCosts} />
      <FormEnd error={error} saving={saving} onSave={submit} onDelete={item && (() => confirm(`Delete "${item.title}"?`, 'It goes for everyone on the trip.', 'Delete', remove))} />
    </Sheet>
  )
}
