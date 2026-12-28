-- Addition 4: a currency for each trip, and expenses paid in another currency.
-- Run after 08_itinerary_splits.sql. Existing trips stay in US dollars, and no amounts change.

begin;

-- ── TRIP CURRENCY ──
alter table public.trips add column if not exists currency text not null default 'USD' check (currency in (
  'USD', 'EUR', 'GBP', 'CAD', 'MXN', 'AUD', 'BRL', 'CHF', 'CNY', 'CZK', 'DKK', 'HKD',
  'ILS', 'INR', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'SEK', 'SGD', 'THB', 'ZAR'
));

-- Saved amounts are in the trip's currency, so it can't change once there are any.
create or replace function public.keep_trip_currency()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.expenses where trip_id = new.id)
    or exists (select 1 from public.settlements where trip_id = new.id) then
    raise exception 'The currency can''t change after expenses are added';
  end if;
  return new;
end;
$$;
drop trigger if exists keep_trip_currency on public.trips;
create trigger keep_trip_currency before update on public.trips
  for each row when (old.currency is distinct from new.currency) execute function public.keep_trip_currency();

-- ── EXPENSES IN ANOTHER CURRENCY ──
-- "amount" is always in the trip's currency. These keep what was really paid and the rate used that day.
alter table public.expenses
  add column if not exists original_amount numeric check (original_amount > 0),
  add column if not exists original_currency text check (original_currency ~ '^[A-Z]{3}$'),
  add column if not exists exchange_rate numeric check (exchange_rate > 0);

-- save_expense is replaced by the same function with three optional extras: the original amount, currency and rate.
drop function if exists public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid);
drop function if exists public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid, numeric, text, numeric);
create function public.save_expense(
  edit_id uuid, for_trip uuid, expense_name text, total numeric, payer uuid, shares jsonb,
  for_item uuid default null, original_total numeric default null, original_code text default null, rate numeric default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved_id uuid;
begin
  if not public.is_trip_member(for_trip) then
    raise exception 'Not a member of this trip';
  end if;
  -- Keeps the trip's currency from changing while this is saved.
  perform 1 from public.trips where id = for_trip for share;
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

  -- Allows a cent of difference for rounding. A wrong rate or total is refused.
  if num_nonnulls(original_total, original_code, rate) not in (0, 3) or (rate is not null and (
    original_code = (select currency from public.trips where id = for_trip)
    or original_total >= 100000000 or rate >= 1000000
    or abs(round(original_total * rate, 2) - total) > 0.01
  )) then
    raise exception 'The original amount and rate do not match the total';
  end if;

  if edit_id is null then
    insert into public.expenses (trip_id, name, amount, paid_by, created_by, itinerary_item_id,
      original_amount, original_currency, exchange_rate)
    values (for_trip, trim(expense_name), total, payer, auth.uid(), for_item, original_total, original_code, rate)
    returning id into saved_id;
  else
    update public.expenses e
    set name = trim(expense_name), amount = total, paid_by = payer, itinerary_item_id = for_item,
        original_amount = original_total, original_currency = original_code, exchange_rate = rate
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
revoke execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid, numeric, text, numeric) from public, anon;
grant execute on function public.save_expense(uuid, uuid, text, numeric, uuid, jsonb, uuid, numeric, text, numeric) to authenticated;

-- ── UPDATES ──
-- The payback message now shows the trip's currency.
create or replace function public.notify_settlement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paid public.settlements := case when tg_op = 'DELETE' then old else new end;
  actor text := coalesce((select name from public.profiles where id = auth.uid()), 'Someone');
begin
  insert into public.notifications (trip_id, user_id, type, title, body)
  select paid.trip_id, person, 'settlement',
    actor || case tg_op when 'INSERT' then ' marked a debt as paid' else ' undid a payment record' end,
    coalesce(f.name, 'Someone') || ' to ' || coalesce(t.name, 'someone') || ': ' ||
      case trips.currency when 'USD' then '$' else trips.currency || ' ' end || to_char(paid.amount, 'FM999,999,999,990.00')
  from unnest(array[paid.from_user, paid.to_user]) person
  join public.trips on trips.id = paid.trip_id
  left join public.profiles f on f.id = paid.from_user
  left join public.profiles t on t.id = paid.to_user
  where person is distinct from auth.uid();
  return null;
end;
$$;

commit;
