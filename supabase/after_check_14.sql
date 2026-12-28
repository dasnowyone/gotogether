-- Read-only. Shows whether database change 14 is in place, and whether older votes will count. Changes nothing.
select string_agg(line, E'\n' order by n) as report from (values
  (1, '14 reminders: ' || case when coalesce(has_function_privilege('authenticated', to_regprocedure('public.add_my_reminders(timestamp)')::oid, 'execute'), false)
      and not coalesce(has_function_privilege('anon', to_regprocedure('public.add_my_reminders(timestamp)')::oid, 'execute'), false)
      and to_regclass('public.notifications_one_reminder') is not null then 'OK' else 'PROBLEM' end),
  (2, 'Older votes that are not yes or no: ' || (select count(*) from public.vote_responses where response is null or response not in ('yes', 'no'))),
  (3, 'Totals: trips ' || (select count(*) from public.trips) || ', expenses ' || (select count(*) from public.expenses)
      || ', payback records ' || (select count(*) from public.settlements) || ', ideas ' || (select count(*) from public.votes)
      || ', votes ' || (select count(*) from public.vote_responses))
) t(n, line);
