-- Step 8: tell members when the plan changes or a debt is marked paid.
-- Run after 04_debts_paid.sql. These appear inside the app only. Nothing is emailed or pushed.

begin;

-- ── ACCESS RULES ──
-- You can mark your own updates as read, and change nothing else about them.
drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read" on public.notifications for update using (user_id = auth.uid());
revoke update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

-- ── ITINERARY CHANGES ──
-- Tells every member except the person who made the change.
create or replace function public.notify_itinerary_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  item public.itinerary_items := case when tg_op = 'DELETE' then old else new end;
  actor text := coalesce((select name from public.profiles where id = auth.uid()), 'Someone');
begin
  if tg_op = 'UPDATE' and new is not distinct from old then
    return null;
  end if;
  insert into public.notifications (trip_id, user_id, type, title, body)
  select item.trip_id, m.user_id, 'itinerary',
    actor || case tg_op when 'INSERT' then ' added to the itinerary' when 'UPDATE' then ' changed the itinerary' else ' removed from the itinerary' end,
    item.title || coalesce(' · ' || to_char(item.item_date, 'FMMon FMDD'), '')
  from public.trip_members m
  join public.trips t on t.id = m.trip_id
  where m.trip_id = item.trip_id and m.user_id is distinct from auth.uid();
  return null;
end;
$$;
drop trigger if exists notify_itinerary_change on public.itinerary_items;
create trigger notify_itinerary_change after insert or update or delete on public.itinerary_items
  for each row execute function public.notify_itinerary_change();

-- ── DEBTS PAID ──
-- Tells the other person when a debt is marked as paid, or when that is undone.
create or replace function public.notify_settlement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paid public.settlements := case when tg_op = 'DELETE' then old else new end;
  actor text := coalesce((select name from public.profiles where id = auth.uid()), 'Someone');
begin
  insert into public.notifications (trip_id, user_id, type, title, body)
  select paid.trip_id, person, 'settlement',
    actor || case tg_op when 'INSERT' then ' marked a debt as paid' else ' undid a payment record' end,
    coalesce(f.name, 'Someone') || ' to ' || coalesce(t.name, 'someone') || ': $' || to_char(paid.amount, 'FM999,999,999,990.00')
  from unnest(array[paid.from_user, paid.to_user]) person
  join public.trips on trips.id = paid.trip_id
  left join public.profiles f on f.id = paid.from_user
  left join public.profiles t on t.id = paid.to_user
  where person is distinct from auth.uid();
  return null;
end;
$$;
drop trigger if exists notify_settlement on public.settlements;
create trigger notify_settlement after insert or delete on public.settlements
  for each row execute function public.notify_settlement();

commit;
