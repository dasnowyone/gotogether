-- Phone app: flights, places to stay and rental cars.
-- Run after 15_phone_app.sql. They are itinerary items with extra details, so the same people can see and change them.
-- Existing items keep their data; the new fields start empty.

begin;

-- ── TRAVEL DETAILS ──
alter table public.itinerary_items
  add column if not exists kind text,          -- 'flight', 'stay' or 'car'. Empty for any other plan.
  add column if not exists provider text,      -- the airline or rental company
  add column if not exists flight_number text,
  add column if not exists end_date date,      -- arrival, check-out or drop-off
  add column if not exists end_location text;  -- where a flight lands or a car goes back

alter table public.itinerary_items drop constraint if exists itinerary_items_kind;
alter table public.itinerary_items add constraint itinerary_items_kind check (kind in ('flight', 'stay', 'car'));
-- A flight over the date line can land the day before it leaves.
alter table public.itinerary_items drop constraint if exists itinerary_items_end_after_start;
alter table public.itinerary_items add constraint itinerary_items_end_after_start check (
  end_date is null or (item_date is not null and end_date >= item_date - case when kind = 'flight' then 1 else 0 end)
);

-- ── REMINDERS ──
-- Same as in 14_reminders.sql, but stays and cars are reminded about on both their first and last day.
create or replace function public.add_my_reminders(local_time timestamp)
returns void language plpgsql security definer set search_path = '' as $$
declare
  hour int := extract(hour from local_time);
  morning boolean := hour < 12;
  plan_day date := local_time::date + case when hour < 12 then 0 else 1 end;
begin
  -- No place on earth is more than 14 hours from UTC, so anything further off isn't a real clock.
  if auth.uid() is null or local_time is null or not isfinite(local_time)
    or abs(extract(epoch from local_time - (now() at time zone 'utc'))) > 15 * 3600
    or hour < 5 or hour between 12 and 17 then
    return;
  end if;

  insert into public.notifications (trip_id, user_id, type, title, body, reminder_key)
  select t.id, auth.uid(), 'reminder',
    case when morning then 'Today in ' else 'Tomorrow in ' end || t.destination,
    string_agg(coalesce(to_char(plan_day + p.at, 'FMHH12:MI AM') || ' ', '') || p.title, ' · ' order by p.place) filter (where p.place <= 5)
      || case when count(*) > 5 then ' · and ' || count(*) - 5 || ' more' else '' end,
    t.id || ':' || plan_day || case when morning then ':morning' else ':evening' end
  from public.trips t
  join public.trip_members m on m.trip_id = t.id and m.user_id = auth.uid()
  left join public.reminder_settings s on s.trip_id = t.id and s.user_id = auth.uid()
  join lateral (
    select e.title, e.at, row_number() over (order by e.at nulls first, i.sort_order, i.created_at) as place
    from public.itinerary_items i
    cross join lateral (
      select i.item_date as day, i.start_time as at,
        case i.kind when 'stay' then 'Check in: ' when 'car' then 'Pick up: ' else '' end || i.title as title
      union all
      select i.end_date, i.end_time, case i.kind when 'stay' then 'Check out: ' else 'Drop off: ' end || i.title
      where i.kind in ('stay', 'car')
    ) e
    where i.trip_id = t.id and e.day = plan_day and (
      not exists (select 1 from public.itinerary_people j where j.item_id = i.id)
      or exists (select 1 from public.itinerary_people j where j.item_id = i.id and j.user_id = auth.uid())
    )
  ) p on true
  where coalesce(case when morning then s.morning_enabled else s.evening_enabled end, true)
  group by t.id, t.destination
  on conflict (user_id, reminder_key) do nothing;
end;
$$;
revoke execute on function public.add_my_reminders(timestamp) from public, anon;
grant execute on function public.add_my_reminders(timestamp) to authenticated;

commit;
