-- =============================================================================
-- RationStock · Make ONE account the Super Admin
-- -----------------------------------------------------------------------------
-- WHEN: after that Google account has logged in to the app at least once
--       (the first login creates its row in public.profiles).
-- HOW:  1. Replace the placeholder email below with the real Gmail address.
--       2. Run it in Supabase Dashboard -> SQL Editor (runs as a trusted
--          database role, so the "you cannot change your own role" guard
--          does not block it — that guard only applies to app users).
--       3. Log out and in again (or just reload): you land on /admin.
-- This file is NOT a migration on purpose: the email is personal and differs
-- per deployment. Don't commit your real email in it.
-- =============================================================================

update public.profiles
   set role = 'super_admin'
 where lower(email) = lower('your.email@example.com');   -- <-- CHANGE THIS

-- Check: should return exactly one row with role = super_admin.
select id, email, full_name, role
  from public.profiles
 where role = 'super_admin';
