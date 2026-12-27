-- Step 5: store each person's share of an expense.
-- Run after 02_itinerary_details.sql. Existing expenses and splits are kept.

begin;

-- ── TABLES ──
alter table public.expenses add column if not exists created_by uuid references public.profiles(id);

-- The live database already has this table, so it is reused. Elsewhere it is created.
create table if not exists public.expense_splits (
  id uuid default gen_random_uuid() primary key,
  expense_id uuid references public.expenses(id) on delete cascade,
  user_id uuid references public.profiles(id),
  amount numeric,
  claimed_paid boolean default false,
  settled boolean default false,
  created_at timestamp with time zone default now(),
  unique (expense_id, user_id)
);
alter table public.expense_splits enable row level security;

alter table public.expense_splits
  alter column expense_id set not null,
  alter column user_id set not null,
  alter column amount set not null;

-- ── EXISTING SPLITS ──
-- Make the shares of each existing expense add up to its total. What others owe stays the same:
-- whatever they don't cover is recorded as the share of the person who paid.
do $do$
begin
  update public.expense_splits set amount = round(amount, 2) where amount <> round(amount, 2);

  if exists (
    select 1 from public.expenses e join public.expense_splits s on s.expense_id = e.id
    where e.paid_by is not null
    group by e.id
    having e.amount <> round(e.amount, 2) or min(s.amount) < 0
      or coalesce(sum(s.amount) filter (where s.user_id <> e.paid_by), 0) > e.amount
  ) then
    raise exception 'Stopped: an existing expense has shares that do not fit its total. Nothing was changed.';
  end if;

  insert into public.expense_splits (expense_id, user_id, amount)
  select e.id, e.paid_by, e.amount - sum(s.amount) filter (where s.user_id <> e.paid_by)
  from public.expenses e join public.expense_splits s on s.expense_id = e.id
  where e.paid_by is not null
  group by e.id
  having e.amount > sum(s.amount) filter (where s.user_id <> e.paid_by)
  on conflict (expense_id, user_id) do update set amount = excluded.amount
    where expense_splits.amount <> excluded.amount;
end;
$do$;

-- ── ACCESS RULES ──
drop policy if exists "Trip members can read splits" on public.expense_splits;
create policy "Trip members can read splits" on public.expense_splits for select using (
  exists (select 1 from public.expenses e where e.id = expense_id and public.is_trip_member(e.trip_id))
);

-- Expenses are saved only through save_expense below, so shares always match the total.
drop policy if exists "Trip members can add expenses" on public.expenses;
drop policy if exists "Trip members can update expenses" on public.expenses;
drop policy if exists "Trip members can add splits" on public.expense_splits;
drop policy if exists "Trip members can update splits" on public.expense_splits;
drop policy if exists "Trip members can delete splits" on public.expense_splits;

-- The person who added it, the person who paid, or the trip's creator can delete it.
drop policy if exists "Trip members can delete expenses" on public.expenses;
drop policy if exists "Expense owners can delete expenses" on public.expenses;
create policy "Expense owners can delete expenses" on public.expenses for delete using (
  public.is_trip_member(trip_id)
  and (created_by = auth.uid() or paid_by = auth.uid() or public.is_trip_creator(trip_id))
);

-- ── SAVE EXPENSE ──
-- Adds an expense, or edits one when edit_id is given. All-or-nothing.
create or replace function public.save_expense(
  edit_id uuid, for_trip uuid, expense_name text, total numeric, payer uuid, shares jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved_id uuid;
begin
  if not public.is_trip_member(for_trip) then
    raise exception 'Not a member of this trip';
  end if;
  if coalesce(trim(expense_name), '') = '' then
    raise exception 'Name is required';
  end if;
  -- The upper limit also rejects the special value NaN.
  if total is null or total <= 0 or total >= 100000000 or total <> round(total, 2) then
    raise exception 'Total must be a positive amount in whole cents';
  end if;
  if exists (
    select 1 from jsonb_array_elements(shares) s
    where (s->>'amount')::numeric <= 0 or (s->>'amount')::numeric <> round((s->>'amount')::numeric, 2)
  ) then
    raise exception 'Shares must be positive amounts in whole cents';
  end if;
  if (select sum((s->>'amount')::numeric) from jsonb_array_elements(shares) s) is distinct from total then
    raise exception 'Shares must add up to the total';
  end if;
  if exists (
    select 1 from (
      select payer as user_id
      union all
      select (s->>'user_id')::uuid from jsonb_array_elements(shares) s
    ) people
    where not exists (
      select 1 from public.trip_members m where m.trip_id = for_trip and m.user_id = people.user_id
    )
  ) then
    raise exception 'Everyone must be a member of this trip';
  end if;

  if edit_id is null then
    insert into public.expenses (trip_id, name, amount, paid_by, created_by)
    values (for_trip, trim(expense_name), total, payer, auth.uid())
    returning id into saved_id;
  else
    update public.expenses e
    set name = trim(expense_name), amount = total, paid_by = payer
    where e.id = edit_id and e.trip_id = for_trip
      and (e.created_by = auth.uid() or e.paid_by = auth.uid() or public.is_trip_creator(for_trip))
    returning e.id into saved_id;
    if saved_id is null then
      raise exception 'Expense not found, or not yours to edit';
    end if;
    delete from public.expense_splits where expense_id = saved_id;
  end if;

  insert into public.expense_splits (expense_id, user_id, amount)
  select saved_id, (s->>'user_id')::uuid, (s->>'amount')::numeric from jsonb_array_elements(shares) s;
  return saved_id;
end;
$$;
revoke execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb) from public, anon;
grant execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb) to authenticated;

-- ── LEAVING A TRIP ──
-- Someone who is part of a trip's expenses can't leave or be removed, or their debts would lose their name.
create or replace function public.keep_members_with_expenses()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.trips where id = old.trip_id) and exists (
    select 1 from public.expenses e
    left join public.expense_splits s on s.expense_id = e.id
    where e.trip_id = old.trip_id and (e.paid_by = old.user_id or s.user_id = old.user_id)
  ) then
    raise exception 'This member is part of the trip''s expenses';
  end if;
  return old;
end;
$$;
drop trigger if exists keep_members_with_expenses on public.trip_members;
create trigger keep_members_with_expenses before delete on public.trip_members
  for each row execute function public.keep_members_with_expenses();

commit;
