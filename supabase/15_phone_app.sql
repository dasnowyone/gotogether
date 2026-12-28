-- Phone app: invites, account deletion, and private phone details.
-- Run after 14_reminders.sql. All-or-nothing, and safe to run twice. No existing trips, expenses or profiles change.

begin;

-- ── PRIVATE DETAILS ──
-- People in your trips could read your email address. Now they see only your name and payment usernames.
alter table public.profiles add column if not exists former boolean not null default false; -- stands in for someone who deleted their account
revoke all on public.profiles from public, anon, authenticated;
grant select (id, name, persona, vibes, venmo, cashapp, paypal, former, created_at) on public.profiles to authenticated;
grant insert (id, name, email) on public.profiles to authenticated;
grant update (name, persona, vibes, venmo, cashapp, paypal) on public.profiles to authenticated;

-- Where to send each phone's notifications. Only the server can read these. Nothing is sent yet.
create table if not exists public.phones (
  push_token text primary key check (push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists phones_user on public.phones (user_id);
alter table public.phones enable row level security;
revoke all on public.phones from public, anon, authenticated;

-- A phone belongs to whoever signed in on it last.
create or replace function public.save_phone(token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  insert into public.phones (push_token, user_id) values (token, auth.uid())
  on conflict (push_token) do update set user_id = excluded.user_id, updated_at = now();
end;
$$;

create or replace function public.forget_phone(token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.phones where push_token = token and user_id = auth.uid();
$$;

-- ── INVITES ──
-- Invites are made and used only through these functions, so nobody can make one that never expires.
drop policy if exists "Trip members can create invites" on public.invites;
drop policy if exists "Trip members can read invites" on public.invites;
revoke all on public.invites from public, anon, authenticated;

-- Any member can invite. The code works for several people for 7 days, the same as on the web.
create or replace function public.create_invite(for_trip uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  code text;
begin
  if not public.is_trip_member(for_trip) then
    raise exception 'Not a member of this trip';
  end if;
  insert into public.invites (trip_id, invited_by) values (for_trip, auth.uid()) returning token into code;
  return code;
end;
$$;

-- What someone sees before they join. Works before signing in, but only with a working code.
create or replace function public.preview_invite(code text)
returns table (trip_name text, destination text, inviter text)
language sql stable security definer set search_path = '' as $$
  select t.name, t.destination, p.name
  from public.invites i join public.trips t on t.id = i.trip_id left join public.profiles p on p.id = i.invited_by
  where i.token = code and not i.accepted and i.created_at > now() - interval '7 days';
$$;

create or replace function public.join_trip(code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invite public.invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  select * into invite from public.invites i
  where i.token = code and not i.accepted and i.created_at > now() - interval '7 days'
  for update;
  if invite.id is null then
    raise exception 'This invite doesn''t work';
  end if;
  insert into public.trip_members (trip_id, user_id) values (invite.trip_id, auth.uid())
  on conflict (trip_id, user_id) do nothing;
  -- Emailed invites are for one person.
  if found and invite.email is not null then
    update public.invites set accepted = true where id = invite.id;
  end if;
  return invite.trip_id;
end;
$$;

-- ── DELETING AN ACCOUNT ──
-- A stand-in profile has no login. Every other profile is still tied to one, through this column.
alter table public.profiles add column if not exists login_id uuid
  generated always as (case when former then null else id end) stored references auth.users(id) on delete cascade;
do $do$
declare
  old_link text;
begin
  for old_link in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and confrelid = 'auth.users'::regclass and contype = 'f'
      and conkey = array[(select attnum from pg_attribute where attrelid = 'public.profiles'::regclass and attname = 'id')]
  loop
    execute format('alter table public.profiles drop constraint %I', old_link);
  end loop;
  if not has_table_privilege('auth.users', 'DELETE') or row_security_active('auth.users') then
    raise exception 'Stopped: this role can''t delete logins. Nothing was changed.';
  end if;
end;
$do$;

-- Runs just before a login is deleted, from the app or from the Supabase dashboard.
-- Trips with nobody else in them go. Shared trips stay, and their costs move to a nameless "Former member", so nobody's balance changes.
create or replace function public.remove_person()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  trip public.trips;
  heir uuid;
  stand_in uuid;
begin
  -- Holds back expenses being saved for this person at the same moment.
  perform 1 from public.profiles where id = old.id for update;

  for trip in
    select * from public.trips t
    where t.created_by = old.id
      or exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = old.id)
      or exists (select 1 from public.expenses e where e.trip_id = t.id and old.id in (e.paid_by, e.created_by))
      or exists (select 1 from public.expenses e join public.expense_splits s on s.expense_id = e.id where e.trip_id = t.id and s.user_id = old.id)
      or exists (select 1 from public.settlements p where p.trip_id = t.id and old.id in (p.from_user, p.to_user, p.created_by))
    order by t.id for update
  loop
    heir := (
      select m.user_id from public.trip_members m join public.profiles p on p.id = m.user_id
      where m.trip_id = trip.id and m.user_id <> old.id and not p.former
      order by m.joined_at, m.user_id limit 1
    );
    if trip.created_by = old.id then
      if heir is null then
        delete from public.trips where id = trip.id;
        continue;
      end if;
      -- Whoever joined first becomes the organizer.
      update public.trips set created_by = heir where id = trip.id;
      update public.trip_members set role = 'organizer' where trip_id = trip.id and user_id = heir;
      insert into public.notifications (trip_id, user_id, type, title, body)
      values (trip.id, heir, 'member', 'You''re now the organizer', trip.name);
    end if;

    if exists (select 1 from public.expenses e where e.trip_id = trip.id and e.paid_by = old.id)
      or exists (select 1 from public.expenses e join public.expense_splits s on s.expense_id = e.id where e.trip_id = trip.id and s.user_id = old.id)
      or exists (select 1 from public.settlements p where p.trip_id = trip.id and old.id in (p.from_user, p.to_user, p.created_by)) then
      stand_in := gen_random_uuid();
      insert into public.profiles (id, name, former) values (stand_in, 'Former member', true);
      insert into public.trip_members (trip_id, user_id) values (trip.id, stand_in);
      update public.expenses set paid_by = stand_in where trip_id = trip.id and paid_by = old.id;
      update public.expense_splits s set user_id = stand_in from public.expenses e
        where e.id = s.expense_id and e.trip_id = trip.id and s.user_id = old.id;
      update public.settlements set
        from_user = case when from_user = old.id then stand_in else from_user end,
        to_user = case when to_user = old.id then stand_in else to_user end,
        created_by = case when created_by = old.id then stand_in else created_by end
        where trip_id = trip.id and old.id in (from_user, to_user, created_by);
    end if;
    update public.expenses set created_by = null where trip_id = trip.id and created_by = old.id;
    delete from public.trip_members where trip_id = trip.id and user_id = old.id;
  end loop;

  update public.votes set created_by = null where created_by = old.id;
  delete from public.invites where invited_by = old.id or lower(email) = lower(old.email);
  delete from public.profiles where id = old.id;
  -- Stand-ins whose trip is gone aren't needed any more.
  delete from public.profiles p where p.former
    and not exists (select 1 from public.trip_members m where m.user_id = p.id)
    and not exists (select 1 from public.settlements x where p.id in (x.from_user, x.to_user, x.created_by));
  return old;
end;
$$;
do $do$
begin
  if not exists (select 1 from pg_trigger where tgname = 'remove_person' and tgrelid = 'auth.users'::regclass) then
    create trigger remove_person before delete on auth.users
      for each row execute function public.remove_person();
  end if;
end;
$do$;

-- Deletes the account of whoever calls it, and nobody else's.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  delete from auth.users where id = auth.uid();
  if not found then
    raise exception 'The account couldn''t be deleted';
  end if;
end;
$$;

-- ── WHO CAN CALL WHAT ──
revoke execute on function public.save_phone(text), public.forget_phone(text), public.create_invite(uuid),
  public.preview_invite(text), public.join_trip(text), public.delete_my_account(), public.remove_person() from public, anon, authenticated;
grant execute on function public.save_phone(text), public.forget_phone(text), public.create_invite(uuid),
  public.join_trip(text), public.delete_my_account() to authenticated;
grant execute on function public.preview_invite(text) to anon, authenticated;

commit;
