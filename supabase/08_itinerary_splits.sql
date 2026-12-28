-- Addition 3: who's joining each itinerary item, and costs linked to items.
-- Run after 07_payment_links.sql. Existing items count as "everyone", and no existing data changes.

begin;

-- ── WHO'S JOINING ──
-- No rows for an item means everyone is joining, including people who join the trip later.
-- Someone who leaves the trip is taken off its items automatically.
create table if not exists public.itinerary_people (
  item_id uuid not null references public.itinerary_items(id) on delete cascade,
  trip_id uuid not null,
  user_id uuid not null,
  primary key (item_id, user_id),
  foreign key (trip_id, user_id) references public.trip_members(trip_id, user_id) on delete cascade
);
alter table public.itinerary_people enable row level security;

drop policy if exists "Trip members can read who is joining" on public.itinerary_people;
create policy "Trip members can read who is joining" on public.itinerary_people for select using (
  public.is_trip_member(trip_id)
);

-- Any member can set who's joining, the same as editing the item itself. An empty list means everyone.
create or replace function public.set_item_people(for_item uuid, people uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  item_trip uuid := (select trip_id from public.itinerary_items where id = for_item for update);
begin
  if item_trip is null or not public.is_trip_member(item_trip) then
    raise exception 'Itinerary item not found';
  end if;
  delete from public.itinerary_people where item_id = for_item;
  insert into public.itinerary_people (item_id, trip_id, user_id)
  select for_item, item_trip, person from (select distinct unnest(people) as person) chosen;
end;
$$;
revoke execute on function public.set_item_people(uuid, uuid[]) from public, anon;
grant execute on function public.set_item_people(uuid, uuid[]) to authenticated;

-- ── COSTS LINKED TO ITEMS ──
-- Deleting an item keeps its expenses, because people still owe for them.
alter table public.expenses
  add column if not exists itinerary_item_id uuid references public.itinerary_items(id) on delete set null;

-- save_expense is replaced by the same function with one optional extra: the itinerary item.
drop function if exists public.save_expense(uuid, uuid, text, numeric, uuid, jsonb);
drop function if exists public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid);
create function public.save_expense(
  edit_id uuid, for_trip uuid, expense_name text, total numeric, payer uuid, shares jsonb,
  for_item uuid default null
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

  if for_item is not null and not exists (
    select 1 from public.itinerary_items i where i.id = for_item and i.trip_id = for_trip
  ) then
    raise exception 'That itinerary item is not part of this trip';
  end if;

  if edit_id is null then
    insert into public.expenses (trip_id, name, amount, paid_by, created_by, itinerary_item_id)
    values (for_trip, trim(expense_name), total, payer, auth.uid(), for_item)
    returning id into saved_id;
  else
    update public.expenses e
    set name = trim(expense_name), amount = total, paid_by = payer, itinerary_item_id = for_item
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
revoke execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid) from public, anon;
grant execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid) to authenticated;

commit;
