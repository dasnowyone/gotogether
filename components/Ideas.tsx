'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { btnStyle, cardStyle, errorStyle, inputStyle, labelStyle, linkBtnStyle, mutedStyle } from '@/lib/styles'

// ── TYPES ──
type Answer = 'yes' | 'no'
export type Idea = {
  id: string; title: string; meta: string | null; created_by: string | null
  vote_responses: { user_id: string; response: string }[]
}
type Person = { id: string; name: string }
type Props = {
  userId: string; isOrganizer: boolean; ideas: Idea[]; people: Person[]
  onChange: () => Promise<void>; onPlan: (idea: Idea) => void
}

// ── SCREEN ──
// Ideas the group is voting on. Ones already in the itinerary aren't included.
export default function Ideas({ userId, isOrganizer, ideas, people, onChange, onPlan }: Props) {
  const [voted, setVoted] = useState<{ id: string; answer: Answer | null } | null>(null) // shows a vote before it's saved
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  if (!ideas.length) return null

  const nameOf = (id: string) => id === userId ? 'You' : people.find(p => p.id === id)?.name ?? 'Someone'
  const votesOn = (idea: Idea) => idea.vote_responses.filter(r => r.response === 'yes' || r.response === 'no')
  const myAnswer = (idea: Idea) => voted?.id === idea.id ? voted.answer : votesOn(idea).find(r => r.user_id === userId)?.response ?? null

  const finish = async (failed: unknown) => {
    if (failed) { console.error('Vote error:', failed); setError('That couldn\'t be saved. Please try again.') }
    await onChange()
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
    if (!window.confirm(`Remove "${idea.title}" and its votes for everyone?`)) return
    setBusy(true); setError('')
    const { error } = await supabase.from('votes').delete().eq('id', idea.id)
    await finish(error)
  }

  return (
    <section>
      <h2 style={{fontSize:16,margin:'4px 0 10px'}}>Ideas to vote on</h2>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      {ideas.map(idea => {
        const mine = myAnswer(idea)
        const others = votesOn(idea).filter(r => r.user_id !== userId)
        const voters = (answer: Answer) =>
          [...(mine === answer ? [userId] : []), ...others.filter(r => r.response === answer).map(r => r.user_id)]
        const waiting = people.filter(p => p.id === userId ? !mine : !others.some(r => r.user_id === p.id))
        return (
          <div key={idea.id} style={cardStyle}>
            <strong>{idea.title}</strong>
            {idea.meta && <p style={{...mutedStyle,whiteSpace:'pre-line'}}>{idea.meta}</p>}
            {idea.created_by && <p style={{...mutedStyle,fontSize:13}}>Suggested by {idea.created_by === userId ? 'you' : nameOf(idea.created_by)}</p>}
            <div style={{display:'flex',gap:10,margin:'12px 0 8px'}}>
              {([['yes', 'Yes'], ['no', 'No']] as const).map(([answer, label]) => (
                <button key={answer} aria-pressed={mine === answer} aria-label={`${label} to ${idea.title}`} disabled={busy} onClick={() => vote(idea, answer)}
                  style={{...btnStyle,flex:1,border:'1px solid #1a9e7a',background:mine === answer ? '#1a9e7a' : '#fff',color:mine === answer ? '#fff' : '#14785c'}}>
                  {label} · {voters(answer).length}
                </button>
              ))}
            </div>
            {([['yes', 'Yes'], ['no', 'No']] as const).map(([answer, label]) => voters(answer).length > 0 && (
              <p key={answer} style={{...mutedStyle,fontSize:13}}>{label}: {voters(answer).map(nameOf).join(', ')}</p>
            ))}
            <p style={{...mutedStyle,fontSize:13}}>{waiting.length ? `Still to vote: ${waiting.map(p => nameOf(p.id)).join(', ')}` : 'Everyone has voted'}</p>
            <div style={{display:'flex',justifyContent:'space-between',marginTop:6}}>
              <button style={linkBtnStyle} aria-label={`Plan ${idea.title}`} disabled={busy} onClick={() => onPlan(idea)}>Put in itinerary</button>
              {(isOrganizer || idea.created_by === userId) && (
                <button style={{...linkBtnStyle,color:'#c83232'}} aria-label={`Remove ${idea.title}`} disabled={busy} onClick={() => remove(idea)}>Remove</button>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}

// ── COMPONENTS ──
export function IdeaForm({ tripId, onCancel, onSaved }: { tripId: string; onCancel: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle]   = useState('')
  const [notes, setNotes]   = useState('')
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Add your idea.'); return }
    setSaving(true); setError('')
    const { error } = await supabase.from('votes').insert({ trip_id: tripId, title: title.trim(), meta: notes.trim() || null })
    if (error) {
      console.error('Save idea error:', error)
      setError('Your idea couldn\'t be saved. Please try again.')
      setSaving(false)
      return
    }
    await onSaved()
  }

  return (
    <form style={cardStyle} onSubmit={handleSave}>
      <label style={labelStyle}>Your idea
        <input style={inputStyle} value={title} maxLength={120} placeholder="Sunset boat trip" autoFocus onChange={e => setTitle(e.target.value)} />
      </label>
      <label style={labelStyle}>Details (optional)
        <textarea style={{...inputStyle,resize:'vertical'}} rows={2} value={notes} maxLength={1000} placeholder="When, where or how much" onChange={e => setNotes(e.target.value)} />
      </label>
      <p style={{...mutedStyle,margin:'-6px 0 14px'}}>Everyone on the trip can vote yes or no.</p>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <div style={{display:'flex',gap:16}}>
        <button type="submit" style={btnStyle} disabled={saving}>{saving ? 'Saving...' : 'Ask the group'}</button>
        <button type="button" style={linkBtnStyle} onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  )
}
