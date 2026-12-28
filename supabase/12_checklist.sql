-- Addition 8: a shared checklist, with who's bringing each thing.
-- Run after 11_trip_dates.sql. No existing data changes.

begin;

-- ── CHECKLIST ──
create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null check (trim(title) <> '' and length(title) <= 120),
  assigned_to uuid references public.profiles(id) on delete set null, -- empty means nobody yet
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists checklist_items_trip on public.checklist_items (trip_id);
alter table public.checklist_items enable row level security;

-- Any member can add, change, tick and delete items. Only members of the trip can be put down for one.
drop policy if exists "Trip members share the checklist" on public.checklist_items;
create policy "Trip members share the checklist" on public.checklist_items for all
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id) and (assigned_to is null or exists (
    select 1 from public.trip_members m where m.trip_id = checklist_items.trip_id and m.user_id = checklist_items.assigned_to
  )));
revoke all on public.checklist_items from public, anon, authenticated;
grant select, delete on public.checklist_items to authenticated;
grant insert (trip_id, title, assigned_to) on public.checklist_items to authenticated;
grant update (title, assigned_to, done) on public.checklist_items to authenticated;

-- ── LEAVING A TRIP ──
-- What someone was bringing goes back to "nobody yet", so the group notices.
create or replace function public.clear_checklist_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.checklist_items set assigned_to = null, done = false
  where trip_id = old.trip_id and assigned_to = old.user_id;
  return null;
end;
$$;
drop trigger if exists clear_checklist_member on public.trip_members;
create trigger clear_checklist_member after delete on public.trip_members
  for each row execute function public.clear_checklist_member();

-- ── UPDATES ──
-- Tells someone when another person puts them down for an item.
create or replace function public.notify_checklist()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is null or new.assigned_to is not distinct from auth.uid()
    or (tg_op = 'UPDATE' and new.assigned_to is not distinct from old.assigned_to) then
    return null;
  end if;
  insert into public.notifications (trip_id, user_id, type, title, body)
  values (new.trip_id, new.assigned_to, 'checklist',
    coalesce((select name from public.profiles where id = auth.uid()), 'Someone') || ' put you down to bring something', new.title);
  return null;
end;
$$;
drop trigger if exists notify_checklist on public.checklist_items;
create trigger notify_checklist after insert or update on public.checklist_items
  for each row execute function public.notify_checklist();

commit;
