-- =============================================================================
-- Shop appeals: a SUSPENDED shop owner asks the Super Admin to review the
-- suspension (decisions of 2026-12-11).
--
--  1. Table shop_appeals + "only ONE open appeal per shop" (partial unique index).
--  2. RLS: the owner reads their own shop's appeals, the Super Admin reads all.
--     Nobody writes the table directly — only through the functions below.
--  3. submit_shop_appeal(): the owner sends a request (shop must be suspended).
--  4. close_shop_appeal(): the Super Admin replies and closes it
--     (the shop STAYS suspended).
--  5. reactivate_shop(): same as before + closes the shop's open appeal.
-- =============================================================================


-- 1. Table ---------------------------------------------------------------------
create table public.shop_appeals (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops (id) on delete cascade,
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  message     text not null check (char_length(btrim(message)) between 10 and 1000),
  status      text not null default 'open' check (status in ('open', 'closed')),
  admin_reply text check (char_length(admin_reply) <= 1000),
  created_at  timestamptz not null default now(),
  closed_at   timestamptz,
  closed_by   uuid references public.profiles (id) on delete set null,
  -- A closed appeal always has a closing time; an open one never does.
  constraint shop_appeals_closed_valid check ((status = 'closed') = (closed_at is not null))
);

-- Only ONE open appeal per shop at a time (decision). A "partial" unique index
-- covers only the rows that match the WHERE, so closed appeals don't count.
create unique index shop_appeals_one_open_idx
  on public.shop_appeals (shop_id) where status = 'open';

create index shop_appeals_shop_idx   on public.shop_appeals (shop_id, created_at desc);
create index shop_appeals_status_idx on public.shop_appeals (status, created_at desc);
create index shop_appeals_owner_idx  on public.shop_appeals (owner_id);
create index shop_appeals_closed_by_idx on public.shop_appeals (closed_by);


-- 2. RLS -----------------------------------------------------------------------
alter table public.shop_appeals enable row level security;

-- Read only. There are NO insert/update/delete policies, so direct writes are
-- refused; the SECURITY DEFINER functions below are the only way in.
create policy "shop_appeals_select" on public.shop_appeals
  for select to authenticated
  using (
    public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );

revoke all on public.shop_appeals from anon;
revoke insert, update, delete on public.shop_appeals from authenticated;
grant select on public.shop_appeals to authenticated;
grant all on public.shop_appeals to service_role;


-- 3. Owner: send a request -----------------------------------------------------
create or replace function public.submit_shop_appeal(p_message text)
returns uuid
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_shop_id uuid;
  v_id uuid;
begin
  -- The caller's OWN shop, and only while it is suspended.
  select id into v_shop_id
    from public.shops
   where owner_id = auth.uid() and status = 'suspended';

  if v_shop_id is null then
    raise exception 'Only the owner of a suspended shop can send a request'
      using errcode = '42501';
  end if;

  if p_message is null or char_length(btrim(p_message)) not between 10 and 1000 then
    raise exception 'The message must be 10 to 1000 characters' using errcode = '22023';
  end if;

  -- A second open appeal breaks shop_appeals_one_open_idx -> error 23505.
  insert into public.shop_appeals (shop_id, owner_id, message)
  values (v_shop_id, auth.uid(), btrim(p_message))
  returning id into v_id;

  return v_id;
end;
$$;


-- 4. Super Admin: reply and close (the shop stays suspended) -------------------
create or replace function public.close_shop_appeal(p_appeal_id uuid, p_reply text)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can close requests' using errcode = '42501';
  end if;

  if p_reply is null or char_length(btrim(p_reply)) not between 3 and 1000 then
    raise exception 'A reply is required' using errcode = '22023';
  end if;

  update public.shop_appeals
     set status = 'closed',
         admin_reply = btrim(p_reply),
         closed_at = now(),
         closed_by = auth.uid()
   where id = p_appeal_id and status = 'open';

  if not found then
    raise exception 'Request not found or already closed' using errcode = 'P0002';
  end if;
end;
$$;


-- 5. reactivate_shop: as in 20261210102942_shop_suspension.sql, plus it closes
--    the shop's open appeal (decision: closed automatically).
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

  update public.shop_appeals
     set status = 'closed',
         admin_reply = coalesce(admin_reply, 'Your shop was reactivated.'),
         closed_at = now(),
         closed_by = auth.uid()
   where shop_id = p_shop_id and status = 'open';
end;
$$;


-- Who may call the new functions (same pattern as the earlier migrations).
revoke execute on function
  public.submit_shop_appeal(text),
  public.close_shop_appeal(uuid, text)
from public, anon;

grant execute on function
  public.submit_shop_appeal(text),
  public.close_shop_appeal(uuid, text)
to authenticated;
