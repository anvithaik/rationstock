-- =============================================================================
-- Phase 8: announcements + push notifications + banners
--
--  1. announcements.push_sent_count / push_sent_at
--       How many devices got the push (shown in the owner's list).
--       NULL = no push asked, or still sending in the background.
--  2. banners: at most 5 ACTIVE banners per shop (decision), enforced here
--       so even a direct API call can't go over the limit.
--  3. Who should get a push? Three functions used ONLY by our server with
--       the service-role key (never by browsers):
--       - shop_push_audience(shop, card types)  -> customers of a shop
--       - stale_stock_owners()                  -> 7 PM reminder to owners
--       - holiday_tomorrow_audience(date)       -> 7 PM "holiday tomorrow"
--     They return only people who have at least one push subscription.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Sent count on announcements
-- -----------------------------------------------------------------------------
alter table public.announcements
  add column push_sent_count integer check (push_sent_count >= 0),
  add column push_sent_at    timestamptz;


-- -----------------------------------------------------------------------------
-- 2. Max 5 active banners per shop
--    "Active" = switched on AND not already ended (a future-dated banner
--    counts, because it will show later).
-- -----------------------------------------------------------------------------
create or replace function public.banners_limit_active()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  if not new.is_active or (new.ends_at is not null and new.ends_at <= now()) then
    return new;
  end if;

  -- Two uploads at the same moment must not both squeeze in as the 5th:
  -- this lock makes the two transactions for one shop wait for each other.
  perform pg_advisory_xact_lock(hashtextextended(new.shop_id::text, 8));

  select count(*) into v_count
    from public.banners b
   where b.shop_id = new.shop_id
     and b.id <> new.id
     and b.is_active
     and (b.ends_at is null or b.ends_at > now());

  if v_count >= 5 then
    raise exception 'A shop can have at most 5 active banners'
      using errcode = 'P0001', hint = 'banner_limit';
  end if;
  return new;
end;
$$;

create trigger banners_limit_active
  before insert or update of is_active, ends_at, shop_id on public.banners
  for each row execute function public.banners_limit_active();


-- -----------------------------------------------------------------------------
-- 3a. Customers of a shop who should get an announcement push.
--     p_card_types NULL = every card type.
-- -----------------------------------------------------------------------------
create or replace function public.shop_push_audience(
  p_shop_id uuid,
  p_card_types public.card_type[]
)
returns table (user_id uuid, preferred_language text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.preferred_language
    from public.profiles p
   where p.selected_shop_id = p_shop_id
     and p.role = 'user'
     and (p_card_types is null or p.card_type = any (p_card_types))
     and exists (select 1 from public.push_subscriptions s where s.user_id = p.id);
$$;


-- -----------------------------------------------------------------------------
-- 3b. Owners of approved shops whose stock is older than 24 hours
--     (or never saved). Same rule as the dashboard's "stale" warning.
-- -----------------------------------------------------------------------------
create or replace function public.stale_stock_owners()
returns table (
  user_id uuid,
  preferred_language text,
  shop_id uuid,
  shop_name text,
  last_update timestamptz
)
language sql stable security definer set search_path = public
as $$
  select o.id, o.preferred_language, sh.id, sh.shop_name, st.last_update
    from public.shops sh
    join public.profiles o on o.id = sh.owner_id
    left join lateral (
      select max(s.updated_at) as last_update
        from public.stock s
       where s.shop_id = sh.id
    ) st on true
   where sh.status = 'approved'
     and (st.last_update is null or st.last_update < now() - interval '24 hours')
     and exists (select 1 from public.push_subscriptions ps where ps.user_id = o.id);
$$;


-- -----------------------------------------------------------------------------
-- 3c. Customers whose chosen shop has a holiday on p_date (= tomorrow).
-- -----------------------------------------------------------------------------
create or replace function public.holiday_tomorrow_audience(p_date date)
returns table (
  user_id uuid,
  preferred_language text,
  shop_id uuid,
  shop_name text,
  reason text
)
language sql stable security definer set search_path = public
as $$
  select p.id, p.preferred_language, sh.id, sh.shop_name, h.reason
    from public.shop_holidays h
    join public.shops sh    on sh.id = h.shop_id and sh.status = 'approved'
    join public.profiles p  on p.selected_shop_id = sh.id and p.role = 'user'
   where h.date = p_date
     and exists (select 1 from public.push_subscriptions s where s.user_id = p.id);
$$;


-- Only the server (service role) may call 3a–3c: they read other people's
-- profiles. Browsers (anon / authenticated) get "permission denied".
revoke execute on function public.shop_push_audience(uuid, public.card_type[]) from public, anon, authenticated;
revoke execute on function public.stale_stock_owners()                          from public, anon, authenticated;
revoke execute on function public.holiday_tomorrow_audience(date)               from public, anon, authenticated;
grant  execute on function public.shop_push_audience(uuid, public.card_type[]) to service_role;
grant  execute on function public.stale_stock_owners()                          to service_role;
grant  execute on function public.holiday_tomorrow_audience(date)               to service_role;
