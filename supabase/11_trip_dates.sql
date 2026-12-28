-- Addition 6: real start and end dates for trips, for the Today view and the countdown.
-- Run after 09_currencies.sql. It doesn't need 10. Existing trips keep the dates they show now, until the organizer sets real ones.

begin;

alter table public.trips
  add column if not exists start_date date,
  add column if not exists end_date date;

-- Both dates or neither, in the right order, and no longer than a year.
alter table public.trips drop constraint if exists trips_dates_in_order;
alter table public.trips add constraint trips_dates_in_order check (
  (start_date is null and end_date is null)
  or (start_date is not null and end_date is not null and end_date >= start_date and end_date - start_date <= 366)
);

commit;
