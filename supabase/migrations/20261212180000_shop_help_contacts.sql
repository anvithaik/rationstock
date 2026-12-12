-- =============================================================================
-- Complaints & help (board Step 3, 2026-12-12)
-- Part 1: the board's phone numbers + complaint book switch (shops columns).
-- Part 2 (below): shop_complaints, complaints written in the app.
--
-- A ration shop board lists whom to call with a complaint, and says the
-- complaint book is available. The owner fills these in (phone numbers
-- only, decision: officers change, office numbers stay); customers see
-- them on Home with tap-to-call. Toll free 1967 is state-wide, so it is a
-- constant in the app, not a column.
--
-- Same phone format as shops.phone (landline or mobile, digits / spaces /
-- dashes). Existing RLS ("shops_update_owner_or_admin") already lets the
-- owner change their own shop row; shops_guard protects only status / ARD.
-- =============================================================================

alter table public.shops
  add column if not exists dso_phone text
    check (dso_phone ~ '^[0-9][0-9 -]{5,14}$'),       -- District Supply Officer
  add column if not exists tso_phone text
    check (tso_phone ~ '^[0-9][0-9 -]{5,14}$'),       -- Taluk Supply Officer
  add column if not exists inspector_phone text
    check (inspector_phone ~ '^[0-9][0-9 -]{5,14}$'), -- Rationing Inspector
  -- "പരാതി പുസ്തകം ലഭ്യമാണ്" — off until the owner says so (the app
  -- should not claim it for them).
  add column if not exists complaint_book_available boolean not null default false;


-- =============================================================================
-- shop_complaints: the app's "complaint book" (decision, 2026-12-12)
--
-- Like the real book kept at the shop: a customer writes a complaint about
-- THEIR SELECTED shop; the shop owner can read it (and fix the problem);
-- the Super Admin reads all of them (like the inspector). Nobody can edit
-- or delete a complaint — a complaint book has no eraser.
-- The owner sees only the text and the time, not who wrote it: the row has
-- just a random user id, and profiles RLS lets nobody but the person and
-- the Super Admin read a name.
-- A customer can write at most 3 per shop per day (India date), so the
-- book cannot be flooded.
-- =============================================================================

create table public.shop_complaints (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message    text not null check (char_length(btrim(message)) between 5 and 500),
  created_at timestamptz not null default now()
);

create index shop_complaints_shop_idx on public.shop_complaints (shop_id, created_at desc);
create index shop_complaints_user_idx on public.shop_complaints (user_id, created_at desc);

-- Max 3 per customer per shop per India day.
create or replace function public.shop_complaints_daily_limit()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_count int;
begin
  -- Two sends at the same moment must not both squeeze in as the 4th.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 11));

  select count(*) into v_count
    from public.shop_complaints c
   where c.user_id = new.user_id
     and c.shop_id = new.shop_id
     and (c.created_at at time zone 'Asia/Kolkata')::date
         = (now() at time zone 'Asia/Kolkata')::date;

  if v_count >= 3 then
    raise exception 'At most 3 complaints a day for one shop'
      using errcode = 'P0001', hint = 'complaint_limit';
  end if;
  return new;
end;
$$;

create trigger shop_complaints_daily_limit
  before insert on public.shop_complaints
  for each row execute function public.shop_complaints_daily_limit();

-- Privileges: no anon; customers only read and add, never change.
revoke all on public.shop_complaints from anon;
revoke all on public.shop_complaints from authenticated;
grant select, insert on public.shop_complaints to authenticated;
grant all on public.shop_complaints to service_role;

alter table public.shop_complaints enable row level security;

create policy "shop_complaints_select" on public.shop_complaints
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );

create policy "shop_complaints_insert_own_selected_shop" on public.shop_complaints
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_my_selected_shop(shop_id)
    and public.is_approved_shop(shop_id)
  );
