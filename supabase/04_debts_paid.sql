-- Step 7: record when one member has paid another back.
-- Run after 03_expense_splits.sql. This is only a record. No money moves.

begin;

-- ── TABLE ──
create table if not exists public.settlements (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  from_user uuid not null references public.profiles(id),
  to_user uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamp with time zone default now(),
  check (from_user <> to_user)
);
alter table public.settlements enable row level security;

-- ── ACCESS RULES ──
drop policy if exists "Trip members can read settlements" on public.settlements;
create policy "Trip members can read settlements" on public.settlements for select using (
  public.is_trip_member(trip_id)
);

-- Undo: either of the two people involved.
drop policy if exists "Either person can undo a settlement" on public.settlements;
create policy "Either person can undo a settlement" on public.settlements for delete using (
  auth.uid() in (from_user, to_user)
);

-- ── ALREADY PAID ──
-- Carry over splits that were marked paid the old way, so they don't come back as debts.
-- The old marks are then cleared, so running this again can't count them twice.
insert into public.settlements (trip_id, from_user, to_user, amount, created_by)
select e.trip_id, s.user_id, e.paid_by, s.amount, s.user_id
from public.expense_splits s join public.expenses e on e.id = s.expense_id
where (s.claimed_paid or s.settled) and s.amount > 0 and s.user_id <> e.paid_by;

update public.expense_splits set claimed_paid = false, settled = false where claimed_paid or settled;

-- ── MARK AS PAID ──
-- Either of the two people can record it. The amount must match what is owed right now,
-- so two people tapping at once can't record the same debt twice.
create or replace function public.mark_debt_paid(for_trip uuid, debtor uuid, creditor uuid, expected numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owed numeric;
  saved_id uuid;
begin
  if not public.is_trip_member(for_trip) or auth.uid() not in (debtor, creditor) then
    raise exception 'Only the two people involved can mark this as paid';
  end if;
  perform 1 from public.trips where id = for_trip for update;

  select
    coalesce((select sum(s.amount) from public.expense_splits s join public.expenses e on e.id = s.expense_id
              where e.trip_id = for_trip and e.paid_by = creditor and s.user_id = debtor), 0)
    - coalesce((select sum(s.amount) from public.expense_splits s join public.expenses e on e.id = s.expense_id
              where e.trip_id = for_trip and e.paid_by = debtor and s.user_id = creditor), 0)
    - coalesce((select sum(p.amount) from public.settlements p
              where p.trip_id = for_trip and p.from_user = debtor and p.to_user = creditor), 0)
    + coalesce((select sum(p.amount) from public.settlements p
              where p.trip_id = for_trip and p.from_user = creditor and p.to_user = debtor), 0)
  into owed;

  if owed <= 0 or expected is distinct from owed then
    raise exception 'The amount owed has changed';
  end if;

  insert into public.settlements (trip_id, from_user, to_user, amount, created_by)
  values (for_trip, debtor, creditor, owed, auth.uid())
  returning id into saved_id;
  return saved_id;
end;
$$;
revoke execute on function public.mark_debt_paid(uuid, uuid, uuid, numeric) from public, anon;
grant execute on function public.mark_debt_paid(uuid, uuid, uuid, numeric) to authenticated;

commit;
