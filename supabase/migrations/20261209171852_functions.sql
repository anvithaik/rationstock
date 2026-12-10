-- =============================================================================
-- RationStock · Migration 3: HELPER FUNCTIONS
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER = the function runs with the rights of its owner (postgres),
-- not of the caller. We need this for two reasons:
--   1. RLS policies on "profiles" must ask "is this user a super admin?" by
--      reading "profiles" itself. A normal query there would trigger the same
--      policy again -> infinite recursion. A definer function skips RLS.
--   2. approve_shop() must change another user's role, which RLS forbids.
-- Every definer function therefore checks permissions itself and pins
-- search_path, so nobody can trick it with a fake table of the same name.
-- STABLE = no writes, same result within one statement (lets Postgres cache).
-- =============================================================================


-- Is the current user the platform Super Admin?
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin'
  );
$$;

-- Does the current user own this shop AND is it approved? (needed to edit stock etc.)
create or replace function public.owns_shop(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id and owner_id = auth.uid() and status = 'approved'
  );
$$;

-- Does the current user own this shop, in ANY status? (read own data, upload photo)
create or replace function public.is_shop_owner(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id and owner_id = auth.uid()
  );
$$;

-- Is this shop approved (visible to customers)?
create or replace function public.is_approved_shop(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id and status = 'approved'
  );
$$;

-- Is this the shop the current user has chosen as "my ration shop"? (decision 4A)
create or replace function public.is_my_selected_shop(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and selected_shop_id = p_shop_id
  );
$$;


-- -----------------------------------------------------------------------------
-- approve_shop: Super Admin approves a pending shop.
-- A function call runs in ONE transaction: if any step fails, all are undone.
-- -----------------------------------------------------------------------------
create or replace function public.approve_shop(p_shop_id uuid)
returns void
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_owner_id uuid;
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can approve shops' using errcode = '42501';
  end if;

  -- 1. Approve (only a pending shop can be approved).
  update public.shops
     set status = 'approved',
         approved_by = auth.uid(),
         approved_at = now(),
         rejection_reason = null
   where id = p_shop_id and status = 'pending'
  returning owner_id into v_owner_id;

  if v_owner_id is null then
    raise exception 'Shop not found or not pending' using errcode = 'P0002';
  end if;

  -- 2. Promote the owner (never demote a super admin who registered a shop).
  update public.profiles
     set role = 'shop_admin'
   where id = v_owner_id and role = 'user';

  -- 3. Create a stock row for every active item x every card type,
  --    starting as "out of stock" until the owner updates it.
  insert into public.stock (shop_id, card_type, item_id, unit, status)
  select p_shop_id, ct.card_type, i.id, i.default_unit, 'out_of_stock'
    from public.items i
   cross join unnest(enum_range(null::public.card_type)) as ct(card_type)
   where i.is_active
  on conflict (shop_id, card_type, item_id) do nothing;
end;
$$;


-- reject_shop: Super Admin rejects a pending shop with a reason.
create or replace function public.reject_shop(p_shop_id uuid, p_reason text)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can reject shops' using errcode = '42501';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) < 3 then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;

  update public.shops
     set status = 'rejected',
         rejection_reason = btrim(p_reason),
         approved_by = null,
         approved_at = null
   where id = p_shop_id and status = 'pending';

  if not found then
    raise exception 'Shop not found or not pending' using errcode = 'P0002';
  end if;
end;
$$;


-- resubmit_shop: the owner sends a REJECTED registration back for review
-- (after editing it — decision 1A lets them fix even the ARD number).
create or replace function public.resubmit_shop(p_shop_id uuid)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  update public.shops
     set status = 'pending',
         rejection_reason = null
   where id = p_shop_id
     and owner_id = auth.uid()
     and status = 'rejected';

  if not found then
    raise exception 'Only a rejected shop can be resubmitted, by its owner' using errcode = '42501';
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- shop_is_open_now: is the shop open at this moment (India time)?
-- p_at is optional and exists so we can test any date/time.
-- -----------------------------------------------------------------------------
create or replace function public.shop_is_open_now(p_shop_id uuid, p_at timestamptz default now())
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select
          s.status = 'approved'
      -- weekly off day? (dow: 0 = Sunday ... 6 = Saturday)
      and not (extract(dow from l.local_ts)::smallint = any (s.weekly_off))
      -- declared holiday today?
      and not exists (
            select 1 from public.shop_holidays h
             where h.shop_id = s.id and h.date = l.local_ts::date)
      -- inside opening hours?
      and l.local_ts::time >= s.opening_time
      and l.local_ts::time <  s.closing_time
      -- not in the lunch break?
      and not (s.lunch_break_start is not null
               and l.local_ts::time >= s.lunch_break_start
               and l.local_ts::time <  s.lunch_break_end)
      from public.shops s
     -- Convert the moment to a Kerala wall-clock time once, reuse it above.
     cross join lateral (select (p_at at time zone 'Asia/Kolkata') as local_ts) l
     where s.id = p_shop_id
  ), false);
$$;


-- -----------------------------------------------------------------------------
-- nearby_shops: approved shops within p_radius_km, nearest first.
-- Distance uses the Haversine formula (great-circle distance on a sphere):
--   a = sin²(Δlat/2) + cos(lat1)·cos(lat2)·sin²(Δlng/2)
--   d = 2 · R · asin(√a)          with Earth radius R = 6371 km
-- A cheap lat/lng "box" filter runs first (uses an index), then the exact
-- formula only for shops inside the box.
-- -----------------------------------------------------------------------------
create or replace function public.nearby_shops(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision default 10
)
returns table (
  id          uuid,
  shop_name   text,
  ard_number  text,
  place       text,
  district    text,
  lat         double precision,
  lng         double precision,
  distance_km double precision,
  is_open_now boolean
)
language sql stable security definer set search_path = public
as $$
  with params as (
    -- Keep the radius sane (0.5 km .. 100 km) whatever the caller sends.
    select least(greatest(coalesce(p_radius_km, 10), 0.5), 100) as r
  ),
  box as (
    -- 1 degree of latitude ~ 111 km; a degree of longitude shrinks by cos(lat).
    select r,
           r / 111.0                                          as dlat,
           r / (111.0 * greatest(cos(radians(p_lat)), 0.01))  as dlng
      from params
  )
  select s.id, s.shop_name, s.ard_number, s.place, s.district, s.lat, s.lng,
         round(d.km::numeric, 2)::double precision as distance_km,
         public.shop_is_open_now(s.id)              as is_open_now
    from public.shops s
   cross join box b
   cross join lateral (
     select 6371 * 2 * asin(least(1, sqrt(
              power(sin(radians(s.lat - p_lat) / 2), 2)
            + cos(radians(p_lat)) * cos(radians(s.lat))
            * power(sin(radians(s.lng - p_lng) / 2), 2)))) as km
   ) d
   where s.status = 'approved'
     and s.lat between p_lat - b.dlat and p_lat + b.dlat
     and s.lng between p_lng - b.dlng and p_lng + b.dlng
     and d.km <= b.r
   order by d.km
   limit 100;
$$;


-- -----------------------------------------------------------------------------
-- Who may call these functions through the API?
-- Supabase lets every role execute new functions by default; we narrow that:
-- not-logged-in visitors (anon) get nothing, logged-in users get these.
-- (approve/reject still check is_super_admin() inside.)
-- -----------------------------------------------------------------------------
revoke execute on function
  public.is_super_admin(),
  public.owns_shop(uuid),
  public.is_shop_owner(uuid),
  public.is_approved_shop(uuid),
  public.is_my_selected_shop(uuid),
  public.approve_shop(uuid),
  public.reject_shop(uuid, text),
  public.resubmit_shop(uuid),
  public.shop_is_open_now(uuid, timestamptz),
  public.nearby_shops(double precision, double precision, double precision)
from public, anon;

grant execute on function
  public.is_super_admin(),
  public.owns_shop(uuid),
  public.is_shop_owner(uuid),
  public.is_approved_shop(uuid),
  public.is_my_selected_shop(uuid),
  public.approve_shop(uuid),
  public.reject_shop(uuid, text),
  public.resubmit_shop(uuid),
  public.shop_is_open_now(uuid, timestamptz),
  public.nearby_shops(double precision, double precision, double precision)
to authenticated;
