import { useState, type ReactNode } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { boldStyle, cardStyle, color, inputStyle, labelStyle, mutedStyle, rowStyle, textStyle } from '@/lib/styles'

// ── PAGE ──
// A scrolling screen. Pull down to refresh when `onRefresh` is set.
export function Page({ children, onRefresh }: { children: ReactNode; onRefresh?: () => Promise<unknown> }) {
  const [refreshing, setRefreshing] = useState(false)
  const refresh = async () => { setRefreshing(true); await onRefresh?.(); setRefreshing(false) }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.page }} contentContainerStyle={{ padding: 16, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.brand} />}>
      {children}
    </ScrollView>
  )
}

export const Card = ({ children, faded }: { children: ReactNode; faded?: boolean }) =>
  <View style={[cardStyle, faded && { backgroundColor: '#f7fbfa' }]}>{children}</View>
export const Heading = ({ children, first }: { children: ReactNode; first?: boolean }) =>
  <Text accessibilityRole="header" style={{ ...boldStyle, marginTop: first ? 0 : 12, marginBottom: 10 }}>{children}</Text>
export const Muted = ({ children, small, tone }: { children: ReactNode; small?: boolean; tone?: string }) =>
  <Text style={[mutedStyle, small && { fontSize: 13 }, tone ? { color: tone } : null]}>{children}</Text>
export const ErrorText = ({ children }: { children: string }) => children
  ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: color.error, fontSize: 14, marginBottom: 12 }}>{children}</Text> : null

// ── BUTTONS ──
type ButtonProps = { title: string; label?: string; onPress: () => void; disabled?: boolean }
export function Button({ title, label, onPress, disabled, outline, selected, small }: ButtonProps & { outline?: boolean; selected?: boolean; small?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} aria-disabled={disabled} aria-selected={selected} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: outline ? '#fff' : color.brand, borderWidth: 1, borderColor: color.brand, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: small ? 14 : 18, minHeight: small ? 44 : 48, opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}>
      <Text style={{ color: outline ? color.brandText : '#fff', fontSize: 15, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  )
}

export function LinkButton({ title, label, onPress, disabled, danger }: ButtonProps & { danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} aria-disabled={disabled} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => ({ minHeight: 40, justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.6 : 1 })}>
      <Text style={{ color: danger ? color.error : color.brandText, fontSize: 15, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  )
}

// ── FORM FIELDS ──
export function Field({ label, style, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={labelStyle}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#8a9793" style={[inputStyle, input.multiline && { minHeight: 90, textAlignVertical: 'top' }, style]} {...input} />
    </View>
  )
}

type Option = { value: string; label: string }
// Opens a list to choose from.
export function Select({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const chosen = options.find(o => o.value === value)?.label ?? 'Choose'
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={labelStyle}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${chosen}`} onPress={() => setOpen(true)} style={[inputStyle as object, rowStyle]}>
        <Text style={{ ...textStyle, flexShrink: 1 }}>{chosen}</Text>
        <Text style={{ color: color.muted }}>▾</Text>
      </Pressable>
      <Sheet title={label} visible={open} onClose={() => setOpen(false)} list>
        <FlatList data={options} keyExtractor={o => o.value} initialNumToRender={40} renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={item.label} aria-selected={item.value === value}
            onPress={() => { setOpen(false); if (item.value !== value) onChange(item.value) }}
            style={({ pressed }) => ({ ...rowStyle, minHeight: 50, paddingHorizontal: 18, borderBottomWidth: 1, borderColor: color.line, backgroundColor: pressed ? color.page : '#fff' })}>
            <Text style={{ ...textStyle, fontWeight: item.value === value ? '600' : '400', flexShrink: 1 }}>{item.label}</Text>
            {item.value === value && <Text style={{ color: color.brand, fontSize: 17 }}>✓</Text>}
          </Pressable>
        )} />
      </Sheet>
    </View>
  )
}

// A tick box, or one of a set of choices when `radio` is set.
export function Check({ label, checked, onChange, disabled, radio, detail }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; radio?: boolean; detail?: string
}) {
  return (
    <Pressable accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityLabel={label} aria-checked={checked} aria-disabled={disabled} disabled={disabled}
      onPress={() => onChange(radio || !checked)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <Tick checked={checked} round={radio} />
      <Text style={{ ...textStyle, flex: 1 }}>{label}</Text>
      {detail && <Text style={{ fontSize: 15, color: color.muted }}>{detail}</Text>}
    </Pressable>
  )
}
export const Tick = ({ checked, round }: { checked: boolean; round?: boolean }) => (
  <View style={{ width: 24, height: 24, borderRadius: round ? 12 : 7, borderWidth: 2, borderColor: checked ? color.brand : '#a9b8b3',
    backgroundColor: checked ? color.brand : '#fff', alignItems: 'center', justifyContent: 'center' }}>
    {checked && <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 18 }}>✓</Text>}
  </View>
)

// ── SHEET ──
// Slides up over the screen with a form or a list.
export function Sheet({ title, visible, onClose, busy, list, children }: {
  title: string; visible: boolean; onClose: () => void; busy?: boolean; list?: boolean; children: ReactNode
}) {
  const close = () => { if (!busy) onClose() }
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        <View style={{ ...rowStyle, paddingHorizontal: 18, paddingVertical: 10, borderBottomWidth: 1, borderColor: color.line }}>
          <Text accessibilityRole="header" style={{ ...boldStyle, fontSize: 18, flexShrink: 1 }}>{title}</Text>
          <LinkButton title="Cancel" onPress={close} disabled={busy} />
        </View>
        {list ? children : (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'android' ? 'height' : undefined}>
            <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>{children}</ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </Modal>
  )
}

// The bottom of every form: an error if there is one, Save, and sometimes Delete.
export function FormEnd({ error, saving, title = 'Save', busyTitle = 'Saving...', onSave, onDelete, deleteTitle = 'Delete' }: {
  error: string; saving: boolean; title?: string; busyTitle?: string; onSave: () => void; onDelete?: () => void; deleteTitle?: string
}) {
  return (
    <>
      <ErrorText>{error}</ErrorText>
      <Button title={saving ? busyTitle : title} onPress={onSave} disabled={saving} />
      {onDelete && <View style={{ alignItems: 'center', marginTop: 10 }}><LinkButton title={deleteTitle} danger onPress={onDelete} disabled={saving} /></View>}
    </>
  )
}
