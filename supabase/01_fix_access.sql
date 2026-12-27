-- Step 1: fix trip access rules.
-- Run after schema.sql, in the Supabase SQL Editor. All-or-nothing, and safe to run twice.

begin;

-- ── HELPERS ──
-- These look up membership without triggering the access rules again.
-- The live database already has is_trip_member, so it is only created where it's missing.
do $do$
begin
  if to_regprocedure('public.is_trip_member(uuid)') is null then
    create function public.is_trip_member(check_trip_id uuid)
    returns boolean language sql stable security definer set search_path = '' as $$
      select exists (
        select 1 from public.trip_members
        where trip_id = check_trip_id and user_id = auth.uid()
      );
    $$;
  end if;
end;
$do$;

create or replace function public.is_trip_creator(check_trip_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trips
    where id = check_trip_id and created_by = auth.uid()
  );
$$;

-- ── TRIPS ──
-- The creator can always see their own trip, including at the moment it is created.
drop policy if exists "Trip members can read trips" on public.trips;
create policy "Trip members can read trips" on public.trips for select using (
  created_by = auth.uid() or public.is_trip_member(id)
);

-- Whoever creates a trip becomes its first member automatically.
create or replace function public.add_trip_creator_as_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null then
    insert into public.trip_members (trip_id, user_id, role)
    values (new.id, new.created_by, 'organizer')
    on conflict (trip_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists add_trip_creator_as_member on public.trips;
create trigger add_trip_creator_as_member after insert on public.trips
  for each row execute function public.add_trip_creator_as_member();

-- ── TRIP MEMBERS ──
drop policy if exists "Trip members can read members" on public.trip_members;
create policy "Trip members can read members" on public.trip_members for select using (
  public.is_trip_member(trip_id)
);

-- Nobody can add themselves from the browser. Invited people are added by the server (step 3).
drop policy if exists "Users can join trips" on public.trip_members;

-- The older accept_invite function lets a used one-person invite be used again.
-- The app now joins people through the server, so the function is kept but closed to outside calls.
do $do$
begin
  if to_regprocedure('public.accept_invite(text)') is not null then
    revoke execute on function public.accept_invite(text) from public, anon, authenticated;
  end if;
end;
$do$;

-- Only the trip's creator can change members, and only their role and color.
drop policy if exists "Trip members can update members" on public.trip_members;
drop policy if exists "Trip creator can update members" on public.trip_members;
create policy "Trip creator can update members" on public.trip_members for update using (
  public.is_trip_creator(trip_id)
);
revoke update on public.trip_members from anon, authenticated;
grant update (role, color) on public.trip_members to authenticated;

-- You can remove yourself. The trip's creator can remove anyone.
drop policy if exists "Trip members can leave trips" on public.trip_members;
create policy "Trip members can leave trips" on public.trip_members for delete using (
  user_id = auth.uid() or public.is_trip_creator(trip_id)
);

commit;
