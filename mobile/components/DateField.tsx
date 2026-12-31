import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { LinkButton } from '@/components/ui'
import { formatDay, formatTime, onlyMonthChanged, toDay } from '@/lib/dates'
import { color, inputStyle, labelStyle, textStyle } from '@/lib/styles'

type Props = { label: string; mode: 'date' | 'time'; value: string; onChange: (value: string) => void; from?: string; onOpen?: (open: boolean) => void }

// ── COMPONENTS ──
// Picks a day ("2027-06-12") or a time ("19:30") with the phone's own picker. An empty value means not set.
export default function DateField({ label, mode, value, onChange, from, onOpen }: Props) {
  const [open, setOpen] = useState(false)
  const show = (next: boolean) => { setOpen(next); onOpen?.(next) }
  const current = toDate(mode, value || from || '')
  const pick = (date?: Date) => { if (date) onChange(mode === 'date' ? toDay(date) : date.toTimeString().slice(0, 5)) }

  // Tapping a day closes the calendar. Turning to another month or year doesn't, so there's time to pick the day.
  const pickFromCalendar = (date?: Date) => {
    if (date && mode === 'date' && !onlyMonthChanged(value, toDay(date))) show(false)
    pick(date)
  }

  const press = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: current, mode, onChange: (event, date) => { if (event.type === 'set') pick(date) } })
      return
    }
    if (!value) pick(current) // the wheel starts here, so what it shows is what's saved
    show(!open)
  }

  const shown = value && (mode === 'date' ? formatDay(value) : formatTime(value))
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={labelStyle}>{label}</Text>
        {!!value && <LinkButton title="Clear" label={`Clear ${label.toLowerCase()}`} onPress={() => { onChange(''); show(false) }} />}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${shown || 'not set'}`} onPress={press} style={[inputStyle as object, { justifyContent: 'center' }]}>
        <Text style={{ ...textStyle, color: value ? color.text : '#8a9793' }}>{shown || 'Not set'}</Text>
      </Pressable>
      {open && Platform.OS === 'ios' && (
        <>
          <DateTimePicker value={current} mode={mode} display={mode === 'date' ? 'inline' : 'spinner'} accentColor={color.brand} themeVariant="light" onChange={(_event, date) => pickFromCalendar(date)} />
          <View style={{ alignItems: 'flex-end' }}>
            <LinkButton title="Done" label={`Done with ${label.toLowerCase()}`} onPress={() => show(false)} />
          </View>
        </>
      )}
    </View>
  )
}

// ── HELPERS ──
function toDate(mode: Props['mode'], value: string) {
  const now = new Date()
  if (mode === 'date') {
    const [y, m, d] = value.split('-').map(Number)
    return value ? new Date(y, m - 1, d, 12) : now
  }
  const [h, min] = (value || '12:00').split(':').map(Number)
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, min)
}
