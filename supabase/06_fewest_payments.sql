-- Addition 1: mark paybacks as paid from each person's overall balance.
-- Run after 05_trip_updates.sql. This is only a record. No money moves, and no existing data changes.

begin;

-- ── BALANCE ──
-- What someone paid for others, minus their own share, plus paybacks sent, minus paybacks received.
-- Above zero means they are owed money. Below zero means they owe.
create or replace function public.trip_balance(for_trip uuid, person uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select
    coalesce((select sum(s.amount) from public.expense_splits s join public.expenses e on e.id = s.expense_id
              where e.trip_id = for_trip and e.paid_by = person), 0)
    - coalesce((select sum(s.amount) from public.expense_splits s join public.expenses e on e.id = s.expense_id
              where e.trip_id = for_trip and e.paid_by is not null and s.user_id = person), 0)
    + coalesce((select sum(p.amount) from public.settlements p where p.trip_id = for_trip and p.from_user = person), 0)
    - coalesce((select sum(p.amount) from public.settlements p where p.trip_id = for_trip and p.to_user = person), 0);
$$;
revoke execute on function public.trip_balance(uuid, uuid) from public, anon, authenticated;

-- ── MARK AS PAID ──
-- Either of the two people can record it. Both balances must still be what the person saw on screen,
-- so two people tapping at once can't record the same payback twice.
create or replace function public.record_payback(
  for_trip uuid, debtor uuid, creditor uuid, payback numeric, debtor_balance numeric, creditor_balance numeric
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved_id uuid;
begin
  if not public.is_trip_member(for_trip) or auth.uid() is null or auth.uid() not in (debtor, creditor) then
    raise exception 'Only the two people involved can mark this as paid';
  end if;
  perform 1 from public.trips where id = for_trip for update;

  if public.trip_balance(for_trip, debtor) is distinct from debtor_balance
    or public.trip_balance(for_trip, creditor) is distinct from creditor_balance then
    raise exception 'The amount owed has changed';
  end if;
  if payback is null or payback <= 0 or payback <> round(payback, 2)
    or payback > -debtor_balance or payback > creditor_balance then
    raise exception 'That is more than what is owed';
  end if;

  insert into public.settlements (trip_id, from_user, to_user, amount, created_by)
  values (for_trip, debtor, creditor, payback, auth.uid())
  returning id into saved_id;
  return saved_id;
end;
$$;
revoke execute on function public.record_payback(uuid, uuid, uuid, numeric, numeric, numeric) from public, anon;
grant execute on function public.record_payback(uuid, uuid, uuid, numeric, numeric, numeric) to authenticated;

-- The older version worked pair by pair. It is kept, but closed so the two can't be mixed.
revoke execute on function public.mark_debt_paid(uuid, uuid, uuid, numeric) from public, anon, authenticated;

commit;
