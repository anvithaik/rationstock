# RationStock database (Supabase / PostgreSQL)

Everything in the database is created by the SQL files in `migrations/`, applied
in filename order (the number is the creation timestamp). Running them on an
empty Supabase project rebuilds the whole database.

| Migration                             | What it creates                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `*_enums.sql`                         | The 5 enum types                                                                                       |
| `*_tables.sql`                        | 13 tables, CHECK constraints, indexes                                                                  |
| `*_functions.sql`                     | Permission helpers, `approve_shop`, `reject_shop`, `resubmit_shop`, `shop_is_open_now`, `nearby_shops` |
| `*_rls.sql`                           | Table privileges + Row Level Security policies                                                         |
| `*_triggers.sql`                      | Automatic values, audit trail, column-level guards                                                     |
| `*_seed_items.sql`                    | The 7 common ration items with voice keywords                                                          |
| `*_storage.sql`                       | `shop-photos` and `banners` buckets + upload policies                                                  |
| `*_realtime.sql`                      | Live updates for the `stock` table                                                                     |
| `*_shop_suspension.sql` (Phase 4)     | `shops.suspension_reason`, `suspend_shop`, `reactivate_shop`, `shop_last_stock_updates`                |
| `*_shop_follower_count.sql` (Phase 5) | `shop_follower_count(shop)` — how many customers chose this shop                                       |
| `*_phase10_reports.sql` (Phase 10)    | `resolve_my_shop_report`, `admin_weekly_signups`, `admin_shops_by_district`                            |

## Entity–relationship diagram

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1"
  profiles ||--o| shops : "owns (max 1)"
  profiles }o--o| shops : "selected_shop_id"
  shops ||--o{ stock : has
  items ||--o{ stock : "of item"
  items ||--o{ entitlements : "per card type"
  shops ||--o{ stock_history : "audit"
  shops ||--o{ shop_holidays : has
  shops ||--o{ announcements : posts
  shops ||--o{ banners : shows
  shops ||--o{ reviews : receives
  profiles ||--o{ reviews : writes
  shops ||--o{ stock_reports : about
  stock |o--o{ stock_reports : "about row"
  profiles ||--o{ push_subscriptions : devices
  shops ||--o{ voice_logs : "voice attempts"
```

## Enums

| Enum            | Values                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `user_role`     | `user` (card holder), `shop_admin` (approved shop owner), `super_admin`   |
| `card_type`     | `AAY` (yellow), `PHH` (pink, BPL), `NPS` (blue, APL), `NPNS` (white, APL) |
| `shop_status`   | `pending` → `approved` / `rejected`; `approved` ⇄ `suspended`             |
| `stock_status`  | `available`, `low`, `out_of_stock`, `expected`                            |
| `report_status` | `open`, `resolved`, `dismissed`                                           |

## Tables

**profiles** — one row per logged-in person, created automatically by the
`on_auth_user_created` trigger from the Google name and photo. Holds the role,
card type, district/place/location, chosen shop (`selected_shop_id`),
language and whether onboarding is finished. A user can never change their
own `role` (trigger `profiles_guard`).

**shops** — ration shops (ARDs). `owner_id` is UNIQUE, so one shop per owner.
`ard_number` is UNIQUE and stored trimmed + upper-case. Location (`lat`,
`lng`) is required. Timings: opening/closing, optional lunch break, weekly
off days (0 = Sunday … 6 = Saturday). Life cycle: a new registration is always
`pending`; only the Super Admin can approve or reject. A rejected owner may
edit everything (including the ARD number) and resubmit. After approval the
ARD number is read-only. The Super Admin can suspend an approved shop with a
required `suspension_reason` (kept only while suspended — a CHECK constraint)
and reactivate it later.

**items** — what shops distribute (rice, wheat, sugar, kerosene …), with
English and Malayalam names, default unit, and `keywords` used by the voice
parser. Managed by the Super Admin; items are deactivated, not deleted.

**entitlements** — reference info "how much does card type X get of item Y",
as free text because government rules change. One row per card type + item.
Starts empty; the Super Admin fills it.

**stock** — the _current_ stock: one row per shop + card type + item
(UNIQUE). Quantity, unit, status, optional expected date, `source`
(`manual`/`voice`) of the latest change, who changed it and when.
Realtime is enabled on this table.

**stock_history** — audit trail written only by the `stock_log_history`
trigger: old → new quantity and status, source, who, when. Used for the shop's
history and, in future, for predicting when stock arrives.

**shop_holidays** — dates a shop is closed (UNIQUE per shop + date).

**announcements** — messages from a shop to its customers (stock arrival,
holiday, deadline, general), optionally only for some card types, optionally
sent as push notification. Also the notification history.

**banners** — images a shop shows on its customers' home page, with
active flag and start/end dates.

**push_subscriptions** — one row per browser/device that allowed
notifications (Web Push endpoint + encryption keys).

**reviews** — 1–5 star rating + comment, one per user per shop, only for the
user's own selected shop. The Super Admin can hide abusive reviews.

**stock_reports** — "this stock info is wrong" reports from customers (only
for their selected shop). The Super Admin resolves or dismisses them.

**voice_logs** — every voice/typed stock-update attempt: transcript, parsed
result, which parser (`rules` or `ai`), and whether the owner confirmed it.
Used for the daily AI limit and parser accuracy reports. The owner can only
change `confirmed`.

## Functions

| Function                         | Who                      | What                                                                                                        |
| -------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `is_super_admin()`               | used in policies         | Is the caller the Super Admin?                                                                              |
| `owns_shop(shop)`                | used in policies         | Caller owns this shop **and** it is approved                                                                |
| `is_shop_owner(shop)`            | used in policies         | Caller owns this shop (any status)                                                                          |
| `is_approved_shop(shop)`         | used in policies         | Shop is approved                                                                                            |
| `is_my_selected_shop(shop)`      | used in policies         | It is the caller's chosen shop                                                                              |
| `approve_shop(shop)`             | Super Admin              | In one transaction: approve, owner → `shop_admin`, create 28 stock rows (7 items × 4 cards) as out of stock |
| `reject_shop(shop, reason)`      | Super Admin              | Reject a pending shop with a reason                                                                         |
| `resubmit_shop(shop)`            | Owner                    | Rejected → pending again                                                                                    |
| `suspend_shop(shop, reason)`     | Super Admin              | Approved → suspended, with a required reason (hidden from customers)                                        |
| `reactivate_shop(shop)`          | Super Admin              | Suspended → approved, clears the reason                                                                     |
| `shop_last_stock_updates()`      | Logged in                | Latest stock change per shop (RLS applies — the Super Admin sees all)                                       |
| `shop_follower_count(shop)`      | Shop owner / Super Admin | Number of customers who selected this shop (others get null)                                                |
| `shop_is_open_now(shop, at)`     | Logged in                | Open right now in India time? Checks hours, lunch break, weekly off, holidays                               |
| `nearby_shops(lat, lng, km)`     | Logged in                | Approved shops within `km`, nearest first (Haversine formula)                                               |
| `resolve_my_shop_report(report)` | Owner                    | Phase 10: open → resolved, only for a report about the caller's own approved shop                           |
| `admin_weekly_signups(weeks)`    | Super Admin              | Phase 10 chart: new accounts per week (IST, Monday start), 0 for empty weeks                                |
| `admin_shops_by_district()`      | Super Admin              | Phase 10 chart: approved shops in each of the 14 districts (0 included)                                     |

The helpers are `SECURITY DEFINER`: they run with the owner's rights. This
avoids infinite recursion (a policy on `profiles` that reads `profiles`) and
lets `approve_shop` change another user's role. Each one checks permissions
itself and pins `search_path`.

## Security model

1. **Privileges** (the door): visitors who are not logged in (`anon`) can only
   read `items` and `entitlements`. Logged-in users (`authenticated`) may
   query the tables, but RLS decides which rows.
2. **RLS policies** (the lock, on every table): who can see or change which
   rows.

   | Table                        | Read                                         | Write                                                                        |
   | ---------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------- |
   | profiles                     | own row; Super Admin all                     | own row (not `role`)                                                         |
   | shops                        | approved shops; owner's own; Super Admin all | insert 1 pending shop; owner edits details; Super Admin suspends/reactivates |
   | items, entitlements          | everyone                                     | Super Admin                                                                  |
   | stock                        | approved shops' stock                        | owner of an approved shop                                                    |
   | stock_history                | shop owner, Super Admin                      | trigger only                                                                 |
   | shop_holidays, announcements | approved shops                               | owner of an approved shop                                                    |
   | banners                      | active + in date range (owner sees all own)  | owner of an approved shop                                                    |
   | push_subscriptions           | own                                          | own                                                                          |
   | reviews                      | visible reviews                              | own review for own selected shop; Super Admin hides                          |
   | stock_reports                | own; shop owner; Super Admin                 | insert own (selected shop); Super Admin resolves                             |
   | voice_logs                   | shop owner, Super Admin                      | owner inserts, may only set `confirmed`                                      |

3. **Guard triggers** (column-level rules RLS can't express): role can't be
   self-changed; shop status/approval columns only via the functions; ARD
   number only while rejected; review/voice-log fields protected.
4. **CHECK constraints**: mobile `^[6-9][0-9]{9}$`, pincode, 14 districts,
   rating 1–5, opening < closing, lunch inside opening hours, etc.

Customers' phone numbers and emails live only in `profiles`, which nobody but
the user (and the Super Admin) can read.

## Storage

Buckets `shop-photos` and `banners` are public for reading (fast, cacheable
offline; nothing secret). Uploads: images only (JPEG/PNG/WebP), max 2 MB, in a
folder named after the shop id (`<shop_id>/file.webp`), and only by that
shop's owner (`banners` only once the shop is approved).

## Common commands

```bash
npx supabase migration new <name>                 # create a new migration file
npx supabase db push --remote --dry-run           # preview what would be applied
npx supabase db push --remote                     # apply (asks for confirmation)
npx supabase migration list --remote              # local vs remote history
npm run db:types                                  # regenerate src/types/database.ts
```

Never edit a migration that has already been pushed: add a new one.

## Tests

`tests/rls_smoke_test.sql` creates fake users and shops, tries 31 allowed and
forbidden actions (for example shop A editing shop B's stock, a user making
themself Super Admin, reading other users' profiles), then **rolls everything
back** by ending with an error whose message is the report:

```bash
npx supabase db query --remote -f "<absolute path>/supabase/tests/rls_smoke_test.sql"
```

Expected: `RLS SMOKE TEST FINISHED: 31 passed, 0 failed (all test data rolled back)`.
