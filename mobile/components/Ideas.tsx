import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button, Card, ErrorText, Field, FormEnd, Heading, LinkButton, Muted, Sheet } from '@/components/ui'
import { confirm } from '@/lib/confirm'
import { boldStyle, rowStyle } from '@/lib/styles'
import { supabase } from '@/lib/supabase'
import { useTrip } from '@/lib/trip'
import type { Idea } from '@/lib/types'

type Answer = 'yes' | 'no'
const ANSWERS = [['yes', 'Yes'], ['no', 'No']] as const

// ── IDEAS TO VOTE ON ──
// Ones already in the itinerary aren't included.
export default function Ideas({ onPlan }: { onPlan: (idea: Idea) => void }) {
  const { ideas, people, userId, isOrganizer, nameOf, reload } = useTrip()
  const [voted, setVoted] = useState<{ id: string; answer: Answer | null } | null>(null) // shows a vote before it's saved
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  if (!ideas.length) return null

  const named = (id: string) => id === userId ? 'You' : nameOf(id)
  const votesOn = (idea: Idea) => idea.vote_responses.filter(r => r.response === 'yes' || r.response === 'no')
  const myAnswer = (idea: Idea) => voted?.id === idea.id ? voted.answer : votesOn(idea).find(r => r.user_id === userId)?.response ?? null

  const finish = async (failed: unknown) => {
    if (failed) { console.error('Vote error:', failed); setError('That couldn\'t be saved. Please try again.') }
    await reload()
    setVoted(null); setBusy(false)
  }

  // Tapping your answer again takes it back.
  const vote = async (idea: Idea, answer: Answer) => {
    const next = myAnswer(idea) === answer ? null : answer
    setVoted({ id: idea.id, answer: next }); setBusy(true); setError('')
    const { error } = next
      ? await supabase.from('vote_responses').upsert({ vote_id: idea.id, user_id: userId, response: next }, { onConflict: 'vote_id,user_id' })
      : await supabase.from('vote_responses').delete().eq('vote_id', idea.id).eq('user_id', userId)
    await finish(error)
  }

  const remove = async (idea: Idea) => {
    setBusy(true); setError('')
    const { error } = await supabase.from('votes').delete().eq('id', idea.id)
    await finish(error)
  }

  return (
    <View>
      <Heading>Ideas to vote on</Heading>
      <ErrorText>{error}</ErrorText>
      {ideas.map(idea => {
        const mine = myAnswer(idea)
        const others = votesOn(idea).filter(r => r.user_id !== userId)
        const voters = (answer: Answer) => [...(mine === answer ? [userId] : []), ...others.filter(r => r.response === answer).map(r => r.user_id)]
        const waiting = people.filter(p => p.id === userId ? !mine : !others.some(r => r.user_id === p.id))
        return (
          <Card key={idea.id}>
            <Text style={boldStyle}>{idea.title}</Text>
            {!!idea.meta && <Muted>{idea.meta}</Muted>}
            {idea.created_by && <Muted small>Suggested by {idea.created_by === userId ? 'you' : nameOf(idea.created_by)}</Muted>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 6 }}>
              {ANSWERS.map(([answer, label]) => (
                <View key={answer} style={{ flex: 1 }}>
                  <Button title={`${label} · ${voters(answer).length}`} label={`${label} to ${idea.title}`} outline={mine !== answer} selected={mine === answer} disabled={busy} onPress={() => vote(idea, answer)} />
                </View>
              ))}
            </View>
            {ANSWERS.map(([answer, label]) => voters(answer).length > 0 && <Muted small key={answer}>{label}: {voters(answer).map(named).join(', ')}</Muted>)}
            <Muted small>{waiting.length ? `Still to vote: ${waiting.map(p => named(p.id)).join(', ')}` : 'Everyone has voted'}</Muted>
            <View style={{ ...rowStyle, marginTop: 4 }}>
              <LinkButton title="Put in itinerary" label={`Plan ${idea.title}`} disabled={busy} onPress={() => onPlan(idea)} />
              {(isOrganizer || idea.created_by === userId) && (
                <LinkButton title="Remove" label={`Remove ${idea.title}`} danger disabled={busy} onPress={() => confirm(`Remove "${idea.title}"?`, 'The idea and its votes go for everyone.', 'Remove', () => remove(idea))} />
              )}
            </View>
          </Card>
        )
      })}
    </View>
  )
}

// ── COMPONENTS ──
export function IdeaForm({ onClose }: { onClose: () => void }) {
  const { trip, reload } = useTrip()
  const [title, setTitle]   = useState('')
  const [notes, setNotes]   = useState('')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!title.trim()) { setError('Add your idea.'); return }
    setSaving(true); setError('')
    const { error } = await supabase.from('votes').insert({ trip_id: trip.id, title: title.trim(), meta: notes.trim() || null })
    if (error) { console.error('Save idea error:', error); setError('Your idea couldn\'t be saved. Please try again.'); setSaving(false); return }
    await reload(); onClose()
  }

  return (
    <Sheet title="Suggest an idea" visible busy={saving} onClose={onClose}>
      <Field label="Your idea" value={title} onChangeText={setTitle} maxLength={120} placeholder="Sunset boat trip" />
      <Field label="Details (optional)" value={notes} onChangeText={setNotes} maxLength={1000} multiline placeholder="When, where or how much" />
      <Muted>Everyone on the trip can vote yes or no.</Muted>
      <View style={{ height: 14 }} />
      <FormEnd error={error} saving={saving} title="Ask the group" onSave={save} />
    </Sheet>
  )
}
