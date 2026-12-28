-- Addition 10: morning and evening reminders inside the app's updates.
-- Run after 13_voting.sql. No existing data changes. Nothing is emailed or pushed.

begin;

-- ── ONE OF EACH ──
-- Names the trip, day and part of day, so the same reminder is never added twice.
alter table public.notifications add column if not exists reminder_key text;
create unique index if not exists notifications_one_reminder on public.notifications (user_id, reminder_key);

-- ── SETTINGS ──
-- Reminders are on unless someone turns them off for a trip. Everyone controls only their own.
drop policy if exists "Users can insert own reminder settings" on public.reminder_settings;
create policy "Users can insert own reminder settings" on public.reminder_settings for insert with check (
  user_id = auth.uid() and public.is_trip_member(trip_id)
);
drop policy if exists "Users can update own reminder settings" on public.reminder_settings;
create policy "Users can update own reminder settings" on public.reminder_settings for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_trip_member(trip_id));
revoke all on public.reminder_settings from public, anon, authenticated;
grant select on public.reminder_settings to authenticated;
grant insert (trip_id, user_id, morning_enabled, evening_enabled), update (trip_id, user_id, morning_enabled, evening_enabled)
  on public.reminder_settings to authenticated;

-- ── REMINDERS ──
-- The app calls this when someone opens it, with the time on their phone. It only ever adds reminders for that person.
-- From 5 AM to noon: today's plans. From 6 PM: tomorrow's. Plans they're not joining are left out, and an empty day adds nothing.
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
    string_agg(coalesce(to_char(plan_day + p.start_time, 'FMHH12:MI AM') || ' ', '') || p.title, ' · ' order by p.place) filter (where p.place <= 5)
      || case when count(*) > 5 then ' · and ' || count(*) - 5 || ' more' else '' end,
    t.id || ':' || plan_day || case when morning then ':morning' else ':evening' end
  from public.trips t
  join public.trip_members m on m.trip_id = t.id and m.user_id = auth.uid()
  left join public.reminder_settings s on s.trip_id = t.id and s.user_id = auth.uid()
  join lateral (
    select i.title, i.start_time, row_number() over (order by i.start_time nulls first, i.sort_order, i.created_at) as place
    from public.itinerary_items i
    where i.trip_id = t.id and i.item_date = plan_day and (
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
