-- Step 4: dates, times, location and confirmation number for itinerary items.
-- Run after 01_fix_access.sql. Existing items keep their data; the new fields start empty.

begin;

-- ── ITINERARY ──
alter table public.itinerary_items
  add column if not exists item_date date,
  add column if not exists start_time time,
  add column if not exists end_time time,
  add column if not exists location text,
  add column if not exists confirmation text;

commit;
