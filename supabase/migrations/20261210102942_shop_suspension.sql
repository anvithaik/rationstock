-- =============================================================================
-- Phase 4: shop suspension with a REQUIRED reason (Phase 4 decision).
--
--  1. New column shops.suspension_reason — filled only while suspended.
--  2. suspend_shop() / reactivate_shop(): the only way the app changes it,
--     like approve_shop() / reject_shop().
--  3. shops_guard: the owner may not change the reason.
--  4. shop_last_stock_updates(): "last stock update" per shop for the admin
--     shop list (and the stale-shops report in Phase 10).
-- =============================================================================


-- 1. Column + rule: a reason exists exactly while the shop is suspended. -----
alter table public.shops
  add column suspension_reason text;

alter table public.shops
  add constraint shops_suspension_reason_valid check (
    (status = 'suspended') = (suspension_reason is not null)
  );


-- 2. Suspend / reactivate (Super Admin only). ---------------------------------
create or replace function public.suspend_shop(p_shop_id uuid, p_reason text)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can suspend shops' using errcode = '42501';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) < 3 then
    raise exception 'A suspension reason is required' using errcode = '22023';
  end if;

  update public.shops
     set status = 'suspended',
         suspension_reason = btrim(p_reason)
   where id = p_shop_id and status = 'approved';

  if not found then
    raise exception 'Shop not found or not approved' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.reactivate_shop(p_shop_id uuid)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can reactivate shops' using errcode = '42501';
  end if;

  update public.shops
     set status = 'approved',
         suspension_reason = null
   where id = p_shop_id and status = 'suspended';

  if not found then
    raise exception 'Shop not found or not suspended' using errcode = 'P0002';
  end if;
end;
$$;


-- 3. shops_guard: same as before + the owner can't touch suspension_reason. --
create or replace function public.shops_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Always store the ARD number trimmed and in capitals.
  new.ard_number := upper(btrim(new.ard_number));

  if not public.is_api_user() then
    return new;                                   -- approve_shop() etc.: allow
  end if;

  -- New registration: whatever the client sent, it starts as pending.
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.rejection_reason := null;
    new.suspension_reason := null;
    new.approved_by := null;
    new.approved_at := null;
    return new;
  end if;

  -- UPDATE ---------------------------------------------------------------
  if new.owner_id is distinct from old.owner_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Shop owner cannot be changed' using errcode = '42501';
  end if;

  if public.is_super_admin() then
    -- The Super Admin may suspend an approved shop or reactivate a suspended
    -- one (the app uses suspend_shop() / reactivate_shop()). Approving /
    -- rejecting must go through approve_shop() / reject_shop(), which also
    -- update the owner's role and stock.
    if new.status is distinct from old.status
       and not ((old.status = 'approved'  and new.status = 'suspended')
             or (old.status = 'suspended' and new.status = 'approved')) then
      raise exception 'Use approve_shop() or reject_shop() for this status change'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Shop owner: may edit details and timings, but not the admin columns.
  if new.status              is distinct from old.status
     or new.rejection_reason  is distinct from old.rejection_reason
     or new.suspension_reason is distinct from old.suspension_reason
     or new.approved_by       is distinct from old.approved_by
     or new.approved_at       is distinct from old.approved_at then
    raise exception 'You cannot change the shop status' using errcode = '42501';
  end if;

  -- ARD number is fixed, except while a rejected registration is being fixed
  -- (decision 1A).
  if new.ard_number is distinct from old.ard_number and old.status <> 'rejected' then
    raise exception 'The ARD number can only be changed while the registration is rejected'
      using errcode = '42501';
  end if;

  return new;
end;
$$;


-- 4. Last stock update per shop. -------------------------------------------
-- SECURITY INVOKER (the default): RLS on `stock` still applies, so the
-- Super Admin sees every shop, an owner only what they may read anyway.
create or replace function public.shop_last_stock_updates()
returns table (shop_id uuid, last_stock_update timestamptz)
language sql stable set search_path = public
as $$
  select s.shop_id, max(s.updated_at)
    from public.stock s
   group by s.shop_id;
$$;


-- Who may call the new functions (same pattern as the functions migration).
revoke execute on function
  public.suspend_shop(uuid, text),
  public.reactivate_shop(uuid),
  public.shop_last_stock_updates()
from public, anon;

grant execute on function
  public.suspend_shop(uuid, text),
  public.reactivate_shop(uuid),
  public.shop_last_stock_updates()
to authenticated;
