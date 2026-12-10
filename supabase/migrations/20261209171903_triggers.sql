-- =============================================================================
-- RationStock · Migration 5: TRIGGERS
-- -----------------------------------------------------------------------------
-- A trigger is a function Postgres runs automatically BEFORE or AFTER a row
-- is inserted/updated. We use them for:
--   * automatic values (updated_at, updated_by, profile on first login)
--   * the stock_history audit trail
--   * COLUMN-level security that RLS (row-level) can't express.
--
-- How the "guard" triggers know who is calling:
--   current_user = 'authenticated' -> a normal logged-in user via the API.
--   Inside our SECURITY DEFINER functions (approve_shop, ...), the service
--   role, or the SQL editor, current_user is a trusted role instead, and the
--   guards let the change through.
-- =============================================================================


-- True when the current statement comes from a normal app user (not trusted code).
create or replace function public.is_api_user()
returns boolean
language sql stable set search_path = public
as $$
  select current_user in ('authenticated', 'anon');
$$;


-- -----------------------------------------------------------------------------
-- updated_at = now() on every update
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at     before update on public.profiles     for each row execute function public.set_updated_at();
create trigger shops_set_updated_at        before update on public.shops        for each row execute function public.set_updated_at();
create trigger items_set_updated_at        before update on public.items        for each row execute function public.set_updated_at();
create trigger entitlements_set_updated_at before update on public.entitlements for each row execute function public.set_updated_at();
create trigger reviews_set_updated_at      before update on public.reviews      for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- New Google login -> create the matching profiles row.
-- Google puts the name and photo in raw_user_meta_data.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- profiles_guard: a user can NEVER change their own role, and can only pick
-- an approved shop as "my ration shop".
-- -----------------------------------------------------------------------------
create or replace function public.profiles_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if not public.is_api_user() then
    return new;                                   -- trusted code: allow
  end if;

  if new.role is distinct from old.role then
    raise exception 'You cannot change your own role' using errcode = '42501';
  end if;

  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'These profile fields are read-only' using errcode = '42501';
  end if;

  if new.selected_shop_id is distinct from old.selected_shop_id
     and new.selected_shop_id is not null
     and not public.is_approved_shop(new.selected_shop_id) then
    raise exception 'You can only select an approved shop' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard();


-- -----------------------------------------------------------------------------
-- shops_guard: protects status / approval columns and the ARD number.
-- -----------------------------------------------------------------------------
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
    -- one directly. Approving/rejecting must go through approve_shop() /
    -- reject_shop(), which also update the owner's role and stock.
    if new.status is distinct from old.status
       and not ((old.status = 'approved'  and new.status = 'suspended')
             or (old.status = 'suspended' and new.status = 'approved')) then
      raise exception 'Use approve_shop() or reject_shop() for this status change'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Shop owner: may edit details and timings, but not the approval columns.
  if new.status           is distinct from old.status
     or new.rejection_reason is distinct from old.rejection_reason
     or new.approved_by      is distinct from old.approved_by
     or new.approved_at      is distinct from old.approved_at then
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

create trigger shops_guard
  before insert or update on public.shops
  for each row execute function public.shops_guard();


-- -----------------------------------------------------------------------------
-- stock: fill automatic columns before saving
-- -----------------------------------------------------------------------------
create or replace function public.stock_before_write()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and (new.shop_id is distinct from old.shop_id
          or new.card_type is distinct from old.card_type
          or new.item_id is distinct from old.item_id) then
    raise exception 'shop, card type and item of a stock row cannot change'
      using errcode = '42501';
  end if;

  new.updated_at := now();
  -- Record who changed it (from the login token, never from the client).
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;

  -- Default unit = the item's default unit.
  if new.unit is null then
    select i.default_unit into new.unit from public.items i where i.id = new.item_id;
  end if;

  -- An expected date only makes sense for status "expected".
  if new.status <> 'expected' then
    new.expected_date := null;
  end if;

  return new;
end;
$$;

create trigger stock_before_write
  before insert or update on public.stock
  for each row execute function public.stock_before_write();


-- -----------------------------------------------------------------------------
-- stock -> stock_history (audit trail). SECURITY DEFINER because users have
-- no INSERT right on stock_history; only this trigger writes there.
-- Logged on insert, and on update when quantity or status really changed.
-- -----------------------------------------------------------------------------
create or replace function public.stock_log_history()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT'
     or new.quantity is distinct from old.quantity
     or new.status   is distinct from old.status then
    insert into public.stock_history (
      shop_id, card_type, item_id,
      old_quantity, new_quantity, old_status, new_status,
      source, changed_by, changed_at)
    values (
      new.shop_id, new.card_type, new.item_id,
      case when tg_op = 'UPDATE' then old.quantity end, new.quantity,
      case when tg_op = 'UPDATE' then old.status end,   new.status,
      new.source, new.updated_by, new.updated_at);
  end if;
  return null;   -- return value of an AFTER trigger is ignored
end;
$$;

create trigger stock_log_history
  after insert or update on public.stock
  for each row execute function public.stock_log_history();


-- -----------------------------------------------------------------------------
-- reviews_guard: users edit only rating/comment of their own review;
-- the Super Admin may only hide/unhide other people's reviews.
-- -----------------------------------------------------------------------------
create or replace function public.reviews_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if not public.is_api_user() then
    return new;
  end if;

  if new.shop_id is distinct from old.shop_id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Review shop/user cannot change' using errcode = '42501';
  end if;

  if old.user_id = auth.uid() then
    if new.is_hidden is distinct from old.is_hidden and not public.is_super_admin() then
      raise exception 'Only the Super Admin can hide reviews' using errcode = '42501';
    end if;
  else
    -- Super Admin on someone else's review: moderation only.
    if new.rating is distinct from old.rating or new.comment is distinct from old.comment then
      raise exception 'The Super Admin can only hide or unhide reviews' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger reviews_guard
  before update on public.reviews
  for each row execute function public.reviews_guard();


-- -----------------------------------------------------------------------------
-- stock_reports: stamp resolved_at when a report is closed
-- -----------------------------------------------------------------------------
create or replace function public.stock_reports_set_resolved_at()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    new.resolved_at := case when new.status = 'open' then null else now() end;
  end if;
  return new;
end;
$$;

create trigger stock_reports_set_resolved_at
  before update on public.stock_reports
  for each row execute function public.stock_reports_set_resolved_at();


-- -----------------------------------------------------------------------------
-- voice_logs_guard: the owner may only mark a log as confirmed.
-- -----------------------------------------------------------------------------
create or replace function public.voice_logs_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if public.is_api_user()
     and (new.shop_id     is distinct from old.shop_id
       or new.user_id     is distinct from old.user_id
       or new.transcript  is distinct from old.transcript
       or new.language    is distinct from old.language
       or new.parsed_json is distinct from old.parsed_json
       or new.parser      is distinct from old.parser
       or new.created_at  is distinct from old.created_at) then
    raise exception 'Only the confirmed flag of a voice log can change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger voice_logs_guard
  before update on public.voice_logs
  for each row execute function public.voice_logs_guard();


-- is_api_user() runs inside the guard triggers as the logged-in user, so
-- "authenticated" keeps EXECUTE on it (it only returns true/false).
revoke execute on function public.is_api_user() from public, anon;
grant execute on function public.is_api_user() to authenticated;

-- Trigger functions are not meant to be called through the API.
-- (Postgres checks EXECUTE only when a trigger is created, not when it fires.)
revoke execute on function
  public.set_updated_at(),
  public.handle_new_user(),
  public.profiles_guard(),
  public.shops_guard(),
  public.stock_before_write(),
  public.stock_log_history(),
  public.reviews_guard(),
  public.stock_reports_set_resolved_at(),
  public.voice_logs_guard()
from public, anon, authenticated;
