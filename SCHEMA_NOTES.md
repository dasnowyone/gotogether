# Schema Notes — `supabase/schema.sql`

Summary of the GoTogether data model and an honest assessment of its completeness.

## Tables & relationships

Ten tables, all FK-chained off `profiles` (= Supabase `auth.users`) and `trips`:

```
auth.users
  └─ profiles (1:1)
       └─ trips (created_by)
            ├─ trip_members ──┬─ (user_id → profiles)   unique(trip_id, user_id)
            ├─ itinerary_items
            ├─ expenses (paid_by → profiles)
            ├─ votes ──── vote_responses (user_id → profiles)  unique(vote_id, user_id)
            ├─ invites (invited_by → profiles)   token unique
            ├─ notifications (user_id → profiles)
            └─ reminder_settings (user_id → profiles)   unique(trip_id, user_id)
```

Every child FK is `on delete cascade` from `trips`/`profiles`, so deleting a trip or user cleans up everything. RLS is enabled on all ten, with policies gating most access through membership (`exists … from trip_members`).

## Completeness assessment

**Verdict: a solid read-path skeleton, but the write/mutation lifecycle is materially incomplete — roughly ~50–60% of a production data model.** The tables exist for every advertised feature (trips, members, itinerary, expenses, votes, invites, push notifications, reminders), but several features can't actually function under the RLS as written.

### Real bugs / blockers

1. **Broken trip-creation policy (line 138).** `with check (auth.created_by = auth.uid())` references `auth.created_by`, which doesn't exist — it should be `created_by = auth.uid()`. As written this errors, so **creating a trip fails under RLS.**

2. **Missing UPDATE/DELETE policies almost everywhere.** Most tables have only SELECT + INSERT. With RLS on and no matching policy, those operations are silently denied for the anon-key client:
   - `itinerary_items`, `expenses` — **can't edit or delete** items/expenses.
   - `votes` — no update/delete; the `yes`/`no` counters can't be touched by clients.
   - `vote_responses` — **insert only**, so changing your vote is impossible (and `unique(vote_id, user_id)` blocks re-inserting). Voting is effectively one-shot.
   - `notifications` — select only, so the `read` column **can never be set to true** from the client.
   - `trip_members` — no update/delete: can't change role/color, update `paid`/`owes`, or leave a trip.

3. **Profiles are read-own-only (line 131).** There's no policy letting trip members read *each other's* profiles, so you can't display co-travelers' names, `persona`, or `vibes`. The denormalized `paid_by_name`, `trip_members.color`, and `invites.name` are workarounds for this, but `persona`/`vibes` of others are simply unreachable.

### Modeling gaps

4. **No real dates or times.** `trips.dates` is free text (`'Dates TBD'`), and `itinerary_items` has only `section` (`arrival`/`day`/`departure`) + `sort_order` — no date or start_time. Yet the reminder code sends "today's plan" / "tomorrow's plan." The schema **cannot distinguish one day from another**, so per-day scheduled reminders aren't actually supported by the data model.

5. **Expense splitting is weak.** `splits` is an unstructured `text[]`, and `trip_members.paid`/`owes` are denormalized aggregates with **no triggers** to keep them in sync — all balance math must be done in the app and written back manually. There's no per-person share amount and no settlement/"who paid whom back" record.

6. **Vote counts can drift.** `votes.yes`/`no` duplicate what's derivable from `vote_responses`, with no trigger to reconcile them.

7. **Invites carry `phone` but there's no SMS path** (only Resend email). `accepted` is a bare boolean with no link to the resulting `trip_members` row.

8. **Housekeeping absent:** no `updated_at` columns, no soft-delete, no indexes beyond PK/unique (every `trip_id` lookup is a seq scan — fine at small scale), and there's **no messages/chat table**, which most group-trip apps need for discussion.

### What's genuinely solid

- The core entity graph and cascade behavior are sensible and cover the feature set's *nouns*.
- Read-side RLS (membership-gated SELECTs) is consistent and correct.
- Server-side routes use the service-role client, so notifications/reminders writes legitimately bypass the missing client policies — that part works.
