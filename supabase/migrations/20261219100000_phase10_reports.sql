-- =============================================================================
-- Phase 10: reports, reviews & admin analytics (decisions of 2026-12-19).
--
--  1. resolve_my_shop_report(): a shop owner marks a wrong-stock report about
--     THEIR OWN shop as resolved. The table policy still lets only the Super
--     Admin update stock_reports; this function is the one narrow door for
--     owners (open → resolved, nothing else).
--  2. admin_weekly_signups(): new accounts per week (last N weeks, IST,
--     weeks start on Monday) for the Super Admin chart.
--  3. admin_shops_by_district(): approved shops in each of the 14 districts
--     for the Super Admin chart.
--
-- The counting happens here in the database (GROUP BY): the app receives
-- 12 + 14 small rows instead of every profile and shop.
-- Stale shops reuse shop_last_stock_updates() from the Phase 4 migration.
-- =============================================================================


-- 1. Owner resolves a report about their own (approved) shop ---------------
create or replace function public.resolve_my_shop_report(p_report_id uuid)
returns void
language plpgsql volatile security definer set search_path = public
as $$
begin
  update public.stock_reports r
     set status = 'resolved'          -- resolved_at is stamped by its trigger
   where r.id = p_report_id
     and r.status = 'open'
     and public.owns_shop(r.shop_id); -- caller owns it AND the shop is approved

  if not found then
    raise exception 'Report not found, not yours, or already closed'
      using errcode = 'P0002';
  end if;
end;
$$;


-- 2. New accounts per week --------------------------------------------------
create or replace function public.admin_weekly_signups(p_weeks integer default 12)
returns table (week_start date, new_users bigint)
language plpgsql stable security definer set search_path = public
as $$
declare
  -- Monday of the current week, Indian time.
  v_this_week date := date_trunc('week', now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can see analytics' using errcode = '42501';
  end if;
  if p_weeks is null or p_weeks not between 1 and 52 then
    raise exception 'Weeks must be between 1 and 52' using errcode = '22023';
  end if;

  -- generate_series makes one row per week even when nobody joined that
  -- week, so the chart shows a 0 bar instead of a gap.
  return query
    select w.ws::date,
           count(p.id)
      from generate_series(
             (v_this_week - (p_weeks - 1) * 7)::timestamp,
             v_this_week::timestamp,
             interval '7 days'
           ) as w(ws)
      left join public.profiles p
        on (p.created_at at time zone 'Asia/Kolkata') >= w.ws
       and (p.created_at at time zone 'Asia/Kolkata') <  w.ws + interval '7 days'
     group by w.ws
     order by w.ws;
end;
$$;


-- 3. Approved shops per district --------------------------------------------
create or replace function public.admin_shops_by_district()
returns table (district text, shops bigint)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can see analytics' using errcode = '42501';
  end if;

  -- All 14 districts (same list and order as the shops.district CHECK), so a
  -- district without shops still shows as 0.
  return query
    select d.name,
           count(s.id)
      from unnest(array[
             'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha',
             'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur', 'Palakkad',
             'Malappuram', 'Kozhikode', 'Wayanad', 'Kannur', 'Kasaragod'
           ]) with ordinality as d(name, pos)
      left join public.shops s
        on s.district = d.name and s.status = 'approved'
     group by d.name, d.pos
     order by d.pos;
end;
$$;


-- Who may call the new functions (same pattern as the earlier migrations).
-- Each function checks the caller's role itself.
revoke execute on function
  public.resolve_my_shop_report(uuid),
  public.admin_weekly_signups(integer),
  public.admin_shops_by_district()
from public, anon;

grant execute on function
  public.resolve_my_shop_report(uuid),
  public.admin_weekly_signups(integer),
  public.admin_shops_by_district()
to authenticated;
