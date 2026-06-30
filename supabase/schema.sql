-- Users profile (extends Supabase auth)
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  name text,
  email text,
  persona text,
  vibes text[] default '{}',
  push_token text,
  created_at timestamp with time zone default now()
);

-- Trips
create table trips (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  destination text not null,
  dates text default 'Dates TBD',
  bg text,
  created_by uuid references profiles(id) on delete cascade,
  created_at timestamp with time zone default now()
);

-- Trip members
create table trip_members (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text default 'member',
  color text default '#1a9e7a',
  paid numeric default 0,
  owes numeric default 0,
  joined_at timestamp with time zone default now(),
  unique(trip_id, user_id)
);

-- Itinerary items
create table itinerary_items (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  section text not null, -- 'arrival', 'day', 'departure'
  title text not null,
  sub text,
  icon text,
  type text,
  link text,
  sort_order integer default 0,
  created_at timestamp with time zone default now()
);

-- Expenses
create table expenses (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  name text not null,
  amount numeric not null,
  paid_by uuid references profiles(id),
  splits text[] default '{}',
  paid_by_name text,
  created_at timestamp with time zone default now()
);

-- Votes
create table votes (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  title text not null,
  meta text,
  yes integer default 0,
  no integer default 0,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default now()
);

-- Vote responses
create table vote_responses (
  id uuid default gen_random_uuid() primary key,
  vote_id uuid references votes(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  response text, -- 'yes' or 'no'
  unique(vote_id, user_id)
);

-- Invites
create table invites (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  invited_by uuid references profiles(id),
  email text,
  phone text,
  name text,
  token text unique default gen_random_uuid()::text,
  accepted boolean default false,
  created_at timestamp with time zone default now()
);

-- Notifications
create table notifications (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  type text,
  title text,
  body text,
  read boolean default false,
  created_at timestamp with time zone default now()
);

-- Reminder settings
create table reminder_settings (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references trips(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  morning_enabled boolean default true,
  evening_enabled boolean default true,
  unique(trip_id, user_id)
);

-- Enable Row Level Security on all tables
alter table profiles enable row level security;
alter table trips enable row level security;
alter table trip_members enable row level security;
alter table itinerary_items enable row level security;
alter table expenses enable row level security;
alter table votes enable row level security;
alter table vote_responses enable row level security;
alter table invites enable row level security;
alter table notifications enable row level security;
alter table reminder_settings enable row level security;

-- Basic RLS policies
create policy "Users can read own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);
create policy "Trip members can read shared profiles" on profiles for select using (
  exists (select 1 from trip_members me join trip_members them on them.trip_id = me.trip_id where me.user_id = auth.uid() and them.user_id = profiles.id)
);

create policy "Trip members can read trips" on trips for select using (
  exists (select 1 from trip_members where trip_id = trips.id and user_id = auth.uid())
);
create policy "Users can create trips" on trips for insert with check (created_by = auth.uid());
create policy "Trip creator can update trips" on trips for update using (created_by = auth.uid());
create policy "Trip creator can delete trips" on trips for delete using (created_by = auth.uid());

create policy "Trip members can read members" on trip_members for select using (
  exists (select 1 from trip_members tm where tm.trip_id = trip_members.trip_id and tm.user_id = auth.uid())
);
create policy "Users can join trips" on trip_members for insert with check (user_id = auth.uid());
create policy "Trip members can update members" on trip_members for update using (
  exists (select 1 from trip_members tm where tm.trip_id = trip_members.trip_id and tm.user_id = auth.uid())
);
create policy "Trip members can leave trips" on trip_members for delete using (
  exists (select 1 from trip_members tm where tm.trip_id = trip_members.trip_id and tm.user_id = auth.uid())
);

create policy "Trip members can read itinerary" on itinerary_items for select using (
  exists (select 1 from trip_members where trip_id = itinerary_items.trip_id and user_id = auth.uid())
);
create policy "Trip members can add itinerary" on itinerary_items for insert with check (
  exists (select 1 from trip_members where trip_id = itinerary_items.trip_id and user_id = auth.uid())
);
create policy "Trip members can update itinerary" on itinerary_items for update using (
  exists (select 1 from trip_members where trip_id = itinerary_items.trip_id and user_id = auth.uid())
);
create policy "Trip members can delete itinerary" on itinerary_items for delete using (
  exists (select 1 from trip_members where trip_id = itinerary_items.trip_id and user_id = auth.uid())
);

create policy "Trip members can read expenses" on expenses for select using (
  exists (select 1 from trip_members where trip_id = expenses.trip_id and user_id = auth.uid())
);
create policy "Trip members can add expenses" on expenses for insert with check (
  exists (select 1 from trip_members where trip_id = expenses.trip_id and user_id = auth.uid())
);

create policy "Trip members can read votes" on votes for select using (
  exists (select 1 from trip_members where trip_id = votes.trip_id and user_id = auth.uid())
);
create policy "Trip members can add votes" on votes for insert with check (
  exists (select 1 from trip_members where trip_id = votes.trip_id and user_id = auth.uid())
);
create policy "Trip members can update votes" on votes for update using (
  exists (select 1 from trip_members where trip_id = votes.trip_id and user_id = auth.uid())
);
create policy "Trip members can delete votes" on votes for delete using (
  exists (select 1 from trip_members where trip_id = votes.trip_id and user_id = auth.uid())
);

create policy "Trip members can read vote responses" on vote_responses for select using (
  exists (select 1 from votes v join trip_members tm on tm.trip_id = v.trip_id where v.id = vote_responses.vote_id and tm.user_id = auth.uid())
);
create policy "Users can submit vote responses" on vote_responses for insert with check (user_id = auth.uid());
create policy "Users can change own vote responses" on vote_responses for update using (user_id = auth.uid());

create policy "Users can read own notifications" on notifications for select using (user_id = auth.uid());
create policy "Users can read own reminder settings" on reminder_settings for select using (user_id = auth.uid());
create policy "Users can update own reminder settings" on reminder_settings for update using (user_id = auth.uid());
create policy "Users can insert own reminder settings" on reminder_settings for insert with check (user_id = auth.uid());
