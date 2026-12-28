-- Addition 2: optional payment usernames, so others can open Venmo, Cash App or PayPal to pay you.
-- Run after 06_fewest_payments.sql. People in your trips can see them. No existing data changes.

begin;

-- ── PROFILES ──
-- Only letters, numbers and the few symbols each service allows, so a username can't alter the link.
alter table public.profiles
  add column if not exists venmo text check (venmo ~ '^[A-Za-z0-9_-]{1,30}$'),
  add column if not exists cashapp text check (cashapp ~ '^[A-Za-z0-9_-]{1,20}$'),
  add column if not exists paypal text check (paypal ~ '^[A-Za-z0-9]{1,20}$');

commit;
