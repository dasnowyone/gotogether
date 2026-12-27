// All money math is done in whole cents, so nothing is lost to rounding.

// ── TYPES ──
export type Share = { user_id: string; amount: number }
export type Expense = {
  id: string; name: string; amount: number; paid_by: string | null; paid_by_name: string | null
  created_by: string | null; expense_shares: Share[]
}
export type Settlement = { id: string; from_user: string; to_user: string; amount: number; created_at: string }
export type DebtLine = { label: string; cents: number }
export type Debt = { from: string; to: string; cents: number; lines: DebtLine[] }

// ── AMOUNTS ──
export const toCents = (amount: number) => Math.round(amount * 100)

export function formatCents(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

// Reads what someone typed, such as "1,240.50" or "$40". Returns null if it isn't an amount.
export function parseCents(text: string) {
  const clean = text.replace(/[$,\s]/g, '')
  if (!/^\d{1,8}(\.\d{0,2})?$|^\.\d{1,2}$/.test(clean)) return null
  return toCents(Number(clean))
}

// Splits evenly. Leftover pennies go one each to the first people.
export function splitEqually(cents: number, people: number) {
  const base = Math.floor(cents / people)
  return Array.from({ length: people }, (_, i) => base + (i < cents % people ? 1 : 0))
}

// ── WHO OWES WHOM ──
// One line per pair of people: what each owes the other, minus what was already paid back.
export function getDebts(expenses: Expense[], settlements: Settlement[]): Debt[] {
  const pairs = new Map<string, Debt>()
  const add = (from: string, to: string, cents: number, label: string) => {
    const [a, b] = from < to ? [from, to] : [to, from]
    const debt = pairs.get(`${a}:${b}`) ?? { from: a, to: b, cents: 0, lines: [] }
    const signed = from === a ? cents : -cents
    debt.cents += signed
    debt.lines.push({ label, cents: signed })
    pairs.set(`${a}:${b}`, debt)
  }
  for (const expense of expenses) {
    for (const share of expense.expense_shares) {
      if (expense.paid_by && share.user_id !== expense.paid_by) {
        add(share.user_id, expense.paid_by, toCents(share.amount), expense.name)
      }
    }
  }
  for (const paid of settlements) add(paid.to_user, paid.from_user, toCents(paid.amount), 'Paid back')

  return Array.from(pairs.values())
    .filter(debt => debt.cents !== 0)
    .map(debt => debt.cents > 0 ? debt : {
      from: debt.to, to: debt.from, cents: -debt.cents,
      lines: debt.lines.map(line => ({ ...line, cents: -line.cents })),
    })
    .sort((x, y) => y.cents - x.cents)
}
