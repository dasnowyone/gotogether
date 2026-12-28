-- Addition 5: a private budget for each person on a trip.
-- Run after 09_currencies.sql. No existing data changes.

begin;

-- ── BUDGETS ──
-- Someone who leaves the trip loses their budget for it.
-- The currency is saved too, so a budget is never read as the wrong currency if the trip's changes.
create table if not exists public.trip_budgets (
  trip_id uuid not null,
  user_id uuid not null default auth.uid(),
  amount numeric not null check (amount > 0 and amount < 100000000 and amount = round(amount, 2)),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  primary key (trip_id, user_id),
  foreign key (trip_id, user_id) references public.trip_members(trip_id, user_id) on delete cascade
);
alter table public.trip_budgets enable row level security;

-- Only you can see or change your own budget. Not even the organizer can.
drop policy if exists "People manage their own budget" on public.trip_budgets;
create policy "People manage their own budget" on public.trip_budgets for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));
revoke all on public.trip_budgets from public, anon, authenticated;
grant select, insert, update, delete on public.trip_budgets to authenticated;

commit;
