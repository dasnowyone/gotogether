-- Step 5: store each person's share of an expense.
-- Run after 02_itinerary_details.sql. Existing expenses are kept and show as "Not split yet".

begin;

-- ── TABLES ──
alter table public.expenses add column if not exists created_by uuid references public.profiles(id);

create table if not exists public.expense_shares (
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  primary key (expense_id, user_id)
);
alter table public.expense_shares enable row level security;

-- ── ACCESS RULES ──
drop policy if exists "Trip members can read shares" on public.expense_shares;
create policy "Trip members can read shares" on public.expense_shares for select using (
  exists (select 1 from public.expenses e where e.id = expense_id and public.is_trip_member(e.trip_id))
);

-- Expenses are saved only through save_expense below, so shares always match the total.
drop policy if exists "Trip members can add expenses" on public.expenses;

-- The person who added it, the person who paid, or the trip's creator can delete it.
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
  if exists (select 1 from jsonb_array_elements(shares) s where (s->>'amount')::numeric <> round((s->>'amount')::numeric, 2)) then
    raise exception 'Shares must be in whole cents';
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
    delete from public.expense_shares where expense_id = saved_id;
  end if;

  insert into public.expense_shares (expense_id, user_id, amount)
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
    left join public.expense_shares s on s.expense_id = e.id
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
