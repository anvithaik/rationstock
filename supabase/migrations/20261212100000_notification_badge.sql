-- =============================================================================
-- Unread notifications badge (2026-12-12)
--
-- The red number on the customer's "Notifications" tab = announcements of
-- their shop (for their card) created AFTER they last opened that page.
--
--  1. profiles.notifications_seen_at — "last time I opened Notifications".
--     Kept in the database (decision), so reading on the phone also clears
--     the number on the laptop. Existing users start at now() = 0 unread.
--  2. mark_notifications_seen() — sets it to the DATABASE's now() (the
--     browser's clock can be wrong) and returns that time.
--  3. announcements joins the realtime publication, so the number goes up
--     LIVE when the owner posts (decision). Realtime respects RLS: a user
--     only receives announcements they are allowed to read.
-- =============================================================================

alter table public.profiles
  add column notifications_seen_at timestamptz not null default now();

-- SECURITY INVOKER (the default): runs as the user, so RLS
-- ("profiles_update_own") lets them touch only their own row.
create or replace function public.mark_notifications_seen()
returns timestamptz
language sql
set search_path = public
as $$
  update public.profiles
     set notifications_seen_at = now()
   where id = auth.uid()
  returning notifications_seen_at;
$$;

revoke execute on function public.mark_notifications_seen() from public, anon;
grant  execute on function public.mark_notifications_seen() to authenticated;

alter publication supabase_realtime add table public.announcements;
