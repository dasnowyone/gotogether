-- Addition 9: voting on ideas, using the vote tables that already exist.
-- Run after 12_checklist.sql. No existing data changes.

begin;

-- ── IDEAS ──
-- An idea added to the itinerary links to its item and leaves the voting list. If the item is deleted, the idea comes back.
alter table public.votes add column if not exists item_id uuid references public.itinerary_items(id) on delete set null;
alter table public.votes alter column created_by set default auth.uid();

-- Any member can suggest an idea. It can't be reworded after people vote, only removed by whoever suggested it or the organizer.
drop policy if exists "Trip members can add votes" on public.votes;
create policy "Trip members can add votes" on public.votes for insert with check (
  public.is_trip_member(trip_id) and created_by = auth.uid()
);
drop policy if exists "Trip members can update votes" on public.votes;
create policy "Trip members can update votes" on public.votes for update
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id) and (item_id is null or exists (
    select 1 from public.itinerary_items i where i.id = votes.item_id and i.trip_id = votes.trip_id
  )));
drop policy if exists "Trip members can delete votes" on public.votes;
create policy "Trip members can delete votes" on public.votes for delete using (
  public.is_trip_member(trip_id) and (created_by = auth.uid() or public.is_trip_creator(trip_id))
);
revoke all on public.votes from public, anon, authenticated;
grant select, delete on public.votes to authenticated;
grant insert (trip_id, title, meta) on public.votes to authenticated;
grant update (item_id) on public.votes to authenticated;

-- ── ANSWERS ──
-- Only members of the trip can vote, only as themselves, and only yes or no.
drop policy if exists "Users can submit vote responses" on public.vote_responses;
create policy "Users can submit vote responses" on public.vote_responses for insert with check (
  user_id = auth.uid() and response in ('yes', 'no')
  and exists (select 1 from public.votes v where v.id = vote_responses.vote_id and public.is_trip_member(v.trip_id))
);
drop policy if exists "Users can change own vote responses" on public.vote_responses;
create policy "Users can change own vote responses" on public.vote_responses for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid() and response in ('yes', 'no')
    and exists (select 1 from public.votes v where v.id = vote_responses.vote_id and public.is_trip_member(v.trip_id))
  );
drop policy if exists "Users can remove own vote responses" on public.vote_responses;
create policy "Users can remove own vote responses" on public.vote_responses for delete using (user_id = auth.uid());
revoke all on public.vote_responses from public, anon, authenticated;
grant select, delete on public.vote_responses to authenticated;
grant insert (vote_id, user_id, response), update (vote_id, user_id, response) on public.vote_responses to authenticated;

-- ── LEAVING A TRIP ──
-- Someone who leaves no longer counts in its votes.
create or replace function public.clear_member_votes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vote_responses r using public.votes v
  where v.id = r.vote_id and v.trip_id = old.trip_id and r.user_id = old.user_id;
  return null;
end;
$$;
drop trigger if exists clear_member_votes on public.trip_members;
create trigger clear_member_votes after delete on public.trip_members
  for each row execute function public.clear_member_votes();

-- ── UPDATES ──
-- Tells the other members when someone suggests an idea.
create or replace function public.notify_idea()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (trip_id, user_id, type, title, body)
  select new.trip_id, m.user_id, 'vote',
    coalesce((select name from public.profiles where id = auth.uid()), 'Someone') || ' suggested an idea to vote on', new.title
  from public.trip_members m
  where m.trip_id = new.trip_id and m.user_id is distinct from auth.uid();
  return null;
end;
$$;
drop trigger if exists notify_idea on public.votes;
create trigger notify_idea after insert on public.votes
  for each row execute function public.notify_idea();

commit;
