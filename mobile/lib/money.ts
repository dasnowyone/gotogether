// All money math is done in whole cents, so nothing is lost to rounding.

// ── TYPES ──
export type Share = { user_id: string; amount: number }
export type Expense = {
  id: string; name: string; amount: number; paid_by: string | null; paid_by_name: string | null
  created_by: string | null; itinerary_item_id?: string | null
  original_amount?: number | null; original_currency?: string | null; exchange_rate?: number | null; expense_splits: Share[]
}
export type Settlement = { id: string; from_user: string; to_user: string; amount: number; created_at: string }
// How one person's balance adds up. A net above zero means they are owed money.
export type Balance = { id: string; paid: number; share: number; sent: number; received: number; net: number }
export type Payback = { from: string; to: string; cents: number }

// ── AMOUNTS ──
export const toCents = (amount: number) => Math.round(amount * 100)
export const centsToText = (cents: number) => (cents / 100).toFixed(2)

export function formatCents(cents: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}

// Reads what someone typed, such as "1,240.50" or "$40". Returns null if it isn't an amount.
// A comma must be followed by three digits, so "12,50" is refused instead of read as 1250.
export function parseCents(text: string) {
  if (/,(?!\d{3}(?!\d))/.test(text)) return null
  const clean = text.replace(/[$€£¥₩₹₫฿₱₪,\s]/g, '')
  if (!/^\d{1,8}(\.\d{0,2})?$|^\.\d{1,2}$/.test(clean)) return null
  return toCents(Number(clean))
}

// Splits evenly. Leftover pennies go one each to the first people.
export function splitEqually(cents: number, people: number) {
  const base = Math.floor(cents / people)
  return Array.from({ length: people }, (_, i) => base + (i < cents % people ? 1 : 0))
}

// ── BALANCES ──
export function getBalances(expenses: Expense[], settlements: Settlement[]): Balance[] {
  const people = new Map<string, Balance>()
  const add = (id: string, field: 'paid' | 'share' | 'sent' | 'received', cents: number) => {
    const person = people.get(id) ?? { id, paid: 0, share: 0, sent: 0, received: 0, net: 0 }
    person[field] += cents
    person.net += field === 'paid' || field === 'sent' ? cents : -cents
    people.set(id, person)
  }
  for (const expense of expenses) {
    if (!expense.paid_by) continue
    for (const split of expense.expense_splits) {
      add(expense.paid_by, 'paid', toCents(split.amount))
      add(split.user_id, 'share', toCents(split.amount))
    }
  }
  for (const payback of settlements) {
    add(payback.from_user, 'sent', toCents(payback.amount))
    add(payback.to_user, 'received', toCents(payback.amount))
  }
  return Array.from(people.values()).sort((a, b) => b.net - a.net || (a.id < b.id ? -1 : 1))
}

// ── WHO PAYS WHOM ──
// The fewest paybacks that settle everyone. People whose balances cancel out exactly are settled
// among themselves, because every such group saves one payback.
export function getPaybacks(balances: Balance[]): Payback[] {
  const open = balances.filter(b => b.net !== 0)
  return findGroups(open)
    .flatMap(settleGroup)
    .sort((a, b) => b.cents - a.cents || (a.from + a.to < b.from + b.to ? -1 : 1))
}

// Splits people into as many groups that add up to zero as possible.
// Checks every combination, so past 14 people it settles for one group (still a short list).
function findGroups(people: Balance[]): Balance[][] {
  const n = people.length
  if (n > 14) return [people]
  const size = 1 << n
  const sums = new Array<number>(size).fill(0)
  const groups = new Array<number>(size).fill(0) // most zero-sum groups within each combination
  const last = new Array<number>(size).fill(-1)  // the person to remove to get there
  for (let set = 1; set < size; set++) {
    const low = Math.log2(set & -set)
    sums[set] = sums[set & (set - 1)] + people[low].net
    let best = -1
    for (let i = 0; i < n; i++) {
      if (set & (1 << i) && groups[set ^ (1 << i)] > best) { best = groups[set ^ (1 << i)]; last[set] = i }
    }
    groups[set] = best + (sums[set] === 0 ? 1 : 0)
  }
  // Walk back from everyone, starting a new group each time the remainder adds up to zero.
  const result: Balance[][] = []
  for (let set = size - 1; set; set ^= 1 << last[set]) {
    if (sums[set] === 0) result.push([])
    result[result.length - 1].push(people[last[set]])
  }
  return result
}

// Within a group, the person who owes most pays the person owed most, until everyone is even.
function settleGroup(group: Balance[]): Payback[] {
  const left = group.map(b => ({ id: b.id, net: b.net }))
  const paybacks: Payback[] = []
  for (;;) {
    left.sort((a, b) => a.net - b.net || (a.id < b.id ? -1 : 1))
    const debtor = left[0], creditor = left[left.length - 1]
    if (!debtor || debtor.net === 0) return paybacks
    const cents = Math.min(-debtor.net, creditor.net)
    paybacks.push({ from: debtor.id, to: creditor.id, cents })
    debtor.net += cents
    creditor.net -= cents
  }
}
