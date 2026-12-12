-- =============================================================================
-- Special working days (2026-12-11)
--
-- Sometimes the government makes a Sunday (or another weekly off day) a
-- working day. shop_holidays now holds BOTH kinds of "special day":
--   kind = 'holiday' → closed that day (as before)
--   kind = 'working' → OPEN that day, with its own opening/closing time
--                      (decision: the owner may give different timings).
-- The normal lunch break still applies on a special working day.
-- unique (shop_id, date) already means a date is EITHER a holiday OR a
-- working day, never both.
-- =============================================================================

alter table public.shop_holidays
  add column kind text not null default 'holiday'
    check (kind in ('holiday', 'working')),
  add column opening_time time,
  add column closing_time time,
  -- Holiday → no times. Working day → both times, opening before closing.
  add constraint shop_holidays_times_valid check (
    (kind = 'holiday' and opening_time is null and closing_time is null)
    or (kind = 'working'
        and opening_time is not null
        and closing_time is not null
        and opening_time < closing_time)
  );


-- -----------------------------------------------------------------------------
-- shop_is_open_now: now understands special days.
--   holiday row today  → closed
--   working row today  → open between ITS times (even on a weekly off day)
--   no row             → normal weekly off + normal timings (as before)
-- (create or replace keeps the existing grants.)
-- -----------------------------------------------------------------------------
create or replace function public.shop_is_open_now(p_shop_id uuid, p_at timestamptz default now())
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select
          s.status = 'approved'
      and case
            when h.kind = 'holiday' then false
            when h.kind = 'working' then
                  l.local_ts::time >= h.opening_time
              and l.local_ts::time <  h.closing_time
            else
                  -- weekly off day? (dow: 0 = Sunday ... 6 = Saturday)
                  not (extract(dow from l.local_ts)::smallint = any (s.weekly_off))
              and l.local_ts::time >= s.opening_time
              and l.local_ts::time <  s.closing_time
          end
      -- not in the lunch break?
      and not (s.lunch_break_start is not null
               and l.local_ts::time >= s.lunch_break_start
               and l.local_ts::time <  s.lunch_break_end)
      from public.shops s
     -- Convert the moment to a Kerala wall-clock time once, reuse it above.
     cross join lateral (select (p_at at time zone 'Asia/Kolkata') as local_ts) l
     left join public.shop_holidays h
            on h.shop_id = s.id and h.date = l.local_ts::date
     where s.id = p_shop_id
  ), false);
$$;


-- -----------------------------------------------------------------------------
-- 7 PM "closed tomorrow" push: only real holidays, not special working days.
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
     and h.kind = 'holiday'
     and exists (select 1 from public.push_subscriptions s where s.user_id = p.id);
$$;
