-- Read-only. Run after 15_phone_app.sql. Every row should say ok.
select 'emails are private' as what, case when not has_column_privilege('authenticated', 'public.profiles', 'email', 'SELECT')
  and not has_column_privilege('authenticated', 'public.profiles', 'push_token', 'SELECT') then 'ok' else 'CHECK' end as result
union all select 'names still show', case when has_column_privilege('authenticated', 'public.profiles', 'name', 'SELECT') then 'ok' else 'CHECK' end
union all select 'phones are private', case when not has_table_privilege('authenticated', 'public.phones', 'SELECT') then 'ok' else 'CHECK' end
union all select 'invites are private', case when not has_table_privilege('authenticated', 'public.invites', 'SELECT') then 'ok' else 'CHECK' end
union all select 'every profile has a login', case when not exists (select 1 from public.profiles where login_id is null) then 'ok' else 'CHECK' end
union all select 'deletion step is in place', case when exists (select 1 from pg_trigger where tgname = 'remove_person' and tgrelid = 'auth.users'::regclass) then 'ok' else 'CHECK' end
union all select 'nothing else blocks deletion', case when not exists (
  select 1 from pg_constraint where contype = 'f' and confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
    and connamespace = 'public'::regnamespace and conrelid not in ('public.profiles'::regclass, 'public.trips'::regclass, 'public.trip_members'::regclass,
      'public.expenses'::regclass, 'public.expense_splits'::regclass, 'public.votes'::regclass, 'public.vote_responses'::regclass, 'public.invites'::regclass,
      'public.notifications'::regclass, 'public.reminder_settings'::regclass, 'public.settlements'::regclass, 'public.checklist_items'::regclass, 'public.phones'::regclass)
) then 'ok' else 'CHECK' end
union all select 'totals: ' || (select count(*) from public.trips) || ' trips, ' || (select count(*) from public.expenses) || ' expenses, '
  || (select count(*) from public.settlements) || ' paybacks, ' || (select count(*) from public.profiles) || ' profiles', 'ok';
