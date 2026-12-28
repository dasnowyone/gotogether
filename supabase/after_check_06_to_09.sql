-- Read-only. Shows whether database changes 06 to 09 are in place. Changes nothing.
select string_agg(line, E'\n' order by n) as report from (values
  (1, '06 fewest payments: ' || case when
      coalesce(has_function_privilege('authenticated', to_regprocedure('public.record_payback(uuid,uuid,uuid,numeric,numeric,numeric)')::oid, 'execute'), false)
      and not coalesce(has_function_privilege('authenticated', to_regprocedure('public.mark_debt_paid(uuid,uuid,uuid,numeric)')::oid, 'execute'), false)
      then 'OK' else 'PROBLEM' end),
  (2, '07 payment usernames: ' || case when (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles'
      and column_name in ('venmo', 'cashapp', 'paypal')) = 3 then 'OK' else 'PROBLEM' end),
  (3, '08 itinerary splits: ' || case when to_regclass('public.itinerary_people') is not null
      and coalesce(has_function_privilege('authenticated', to_regprocedure('public.set_item_people(uuid,uuid[])')::oid, 'execute'), false)
      and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'expenses' and column_name = 'itinerary_item_id')
      then 'OK' else 'PROBLEM' end),
  (4, '09 currencies: ' || case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trips' and column_name = 'currency')
      and coalesce(has_function_privilege('authenticated', to_regprocedure('public.save_expense(uuid,uuid,text,numeric,uuid,jsonb,uuid,numeric,text,numeric)')::oid, 'execute'), false)
      then 'OK' else 'NOT RUN YET' end),
  (5, 'Saving expenses: ' || case when (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'save_expense') = 1
      then 'OK' else 'PROBLEM' end),
  (6, 'Totals: trips ' || (select count(*) from public.trips) || ', members ' || (select count(*) from public.trip_members)
      || ', itinerary ' || (select count(*) from public.itinerary_items) || ', expenses ' || (select count(*) from public.expenses)
      || ', splits ' || (select count(*) from public.expense_splits) || ', payback records ' || (select count(*) from public.settlements))
) t(n, line);
