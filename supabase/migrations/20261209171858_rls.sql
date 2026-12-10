-- =============================================================================
-- RationStock · Migration 4: ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
-- RLS = Postgres checks a rule (a "policy") for EVERY row a user tries to read
-- or write. With RLS on and no matching policy, the answer is always "no".
--
--   USING (...)       -> which existing rows can be seen / updated / deleted
--   WITH CHECK (...)  -> what a new or changed row is allowed to look like
--
-- "to authenticated" = only logged-in users; "anon" = not logged in.
-- We write (select auth.uid()) instead of auth.uid() so Postgres computes it
-- once per query instead of once per row (much faster on big tables).
-- Column-level rules (e.g. "can't change your own role") are in triggers
-- (next migration), because policies work on whole rows.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Table privileges (the "door"); RLS policies below are the "lock".
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select on public.items, public.entitlements to anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
-- stock_history is written ONLY by a trigger, never directly.
revoke insert, update, delete on public.stock_history from authenticated;

grant all on all tables in schema public to service_role;


-- Turn RLS on everywhere (Supabase's "auto RLS" setting already did this;
-- repeating it keeps the migrations correct on any project).
alter table public.profiles           enable row level security;
alter table public.shops              enable row level security;
alter table public.items              enable row level security;
alter table public.entitlements       enable row level security;
alter table public.stock              enable row level security;
alter table public.stock_history      enable row level security;
alter table public.shop_holidays      enable row level security;
alter table public.announcements      enable row level security;
alter table public.banners            enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reviews            enable row level security;
alter table public.stock_reports      enable row level security;
alter table public.voice_logs         enable row level security;


-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()));

-- Own row only. The role column is protected by the profiles_guard trigger.
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- No INSERT policy: rows are created by the handle_new_user trigger.
-- No DELETE policy: deleting the auth user cascades.


-- -----------------------------------------------------------------------------
-- shops
-- -----------------------------------------------------------------------------
create policy "shops_select" on public.shops
  for select to authenticated
  using (
    status = 'approved'                       -- anyone logged in: approved shops
    or owner_id = (select auth.uid())         -- owner: own shop in any status
    or (select public.is_super_admin())       -- super admin: everything
  );

-- A logged-in user registers ONE shop for themself, as pending.
-- (one-per-owner is the UNIQUE(owner_id) constraint)
create policy "shops_insert_own_pending" on public.shops
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'pending'
    and approved_by is null
    and approved_at is null
  );

-- Owner edits own shop; super admin edits any (suspend / reactivate).
-- Which COLUMNS may change is decided by the shops_guard trigger.
create policy "shops_update_owner_or_admin" on public.shops
  for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_super_admin()));

create policy "shops_delete_admin" on public.shops
  for delete to authenticated
  using ((select public.is_super_admin()));


-- -----------------------------------------------------------------------------
-- items & entitlements: everyone reads, only the Super Admin writes
-- -----------------------------------------------------------------------------
create policy "items_select_all" on public.items
  for select to anon, authenticated using (true);
create policy "items_insert_admin" on public.items
  for insert to authenticated with check ((select public.is_super_admin()));
create policy "items_update_admin" on public.items
  for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy "items_delete_admin" on public.items
  for delete to authenticated using ((select public.is_super_admin()));

create policy "entitlements_select_all" on public.entitlements
  for select to anon, authenticated using (true);
create policy "entitlements_insert_admin" on public.entitlements
  for insert to authenticated with check ((select public.is_super_admin()));
create policy "entitlements_update_admin" on public.entitlements
  for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy "entitlements_delete_admin" on public.entitlements
  for delete to authenticated using ((select public.is_super_admin()));


-- -----------------------------------------------------------------------------
-- stock: logged-in users read stock of approved shops; only the owner of an
-- APPROVED shop writes (owns_shop). No delete.
-- -----------------------------------------------------------------------------
create policy "stock_select" on public.stock
  for select to authenticated
  using (
    public.is_approved_shop(shop_id)
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );

create policy "stock_insert_owner" on public.stock
  for insert to authenticated
  with check (public.owns_shop(shop_id));

create policy "stock_update_owner" on public.stock
  for update to authenticated
  using (public.owns_shop(shop_id))
  with check (public.owns_shop(shop_id));


-- -----------------------------------------------------------------------------
-- stock_history: read by the shop owner and the Super Admin; written only by
-- the stock_log_history trigger (no insert/update/delete policies at all).
-- -----------------------------------------------------------------------------
create policy "stock_history_select" on public.stock_history
  for select to authenticated
  using (public.is_shop_owner(shop_id) or (select public.is_super_admin()));


-- -----------------------------------------------------------------------------
-- shop_holidays & announcements: logged-in users read (approved shops);
-- the owner of an approved shop writes.
-- -----------------------------------------------------------------------------
create policy "shop_holidays_select" on public.shop_holidays
  for select to authenticated
  using (
    public.is_approved_shop(shop_id)
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );
create policy "shop_holidays_insert_owner" on public.shop_holidays
  for insert to authenticated with check (public.owns_shop(shop_id));
create policy "shop_holidays_update_owner" on public.shop_holidays
  for update to authenticated
  using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy "shop_holidays_delete_owner" on public.shop_holidays
  for delete to authenticated using (public.owns_shop(shop_id));

create policy "announcements_select" on public.announcements
  for select to authenticated
  using (
    public.is_approved_shop(shop_id)
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );
create policy "announcements_insert_owner" on public.announcements
  for insert to authenticated
  with check (public.owns_shop(shop_id) and created_by = (select auth.uid()));
create policy "announcements_update_owner" on public.announcements
  for update to authenticated
  using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy "announcements_delete_owner" on public.announcements
  for delete to authenticated using (public.owns_shop(shop_id));


-- -----------------------------------------------------------------------------
-- banners: customers see only ACTIVE banners inside their date range;
-- the owner sees all of their own (to manage them).
-- -----------------------------------------------------------------------------
create policy "banners_select" on public.banners
  for select to authenticated
  using (
    (public.is_approved_shop(shop_id)
      and is_active
      and starts_at <= now()
      and (ends_at is null or ends_at > now()))
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );
create policy "banners_insert_owner" on public.banners
  for insert to authenticated with check (public.owns_shop(shop_id));
create policy "banners_update_owner" on public.banners
  for update to authenticated
  using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id));
create policy "banners_delete_owner" on public.banners
  for delete to authenticated using (public.owns_shop(shop_id));


-- -----------------------------------------------------------------------------
-- push_subscriptions: each user manages only their own devices.
-- (Sending pushes happens on the server with the service role key.)
-- -----------------------------------------------------------------------------
create policy "push_subscriptions_own" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));


-- -----------------------------------------------------------------------------
-- reviews: everyone reads visible reviews of approved shops; a user writes
-- their own review for THEIR SELECTED shop (decision 4A); the Super Admin
-- can hide. Which columns may change is enforced by the reviews_guard trigger.
-- -----------------------------------------------------------------------------
create policy "reviews_select" on public.reviews
  for select to authenticated
  using (
    (is_hidden = false and public.is_approved_shop(shop_id))
    or user_id = (select auth.uid())
    or (select public.is_super_admin())
  );

create policy "reviews_insert_own_selected_shop" on public.reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and is_hidden = false
    and public.is_my_selected_shop(shop_id)
    and public.is_approved_shop(shop_id)
  );

create policy "reviews_update_own_or_admin" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_super_admin()));


-- -----------------------------------------------------------------------------
-- stock_reports: a user reports wrong stock at THEIR SELECTED shop (4A) and
-- reads their own reports; the shop owner reads their shop's reports;
-- the Super Admin reads and updates (resolves/dismisses) all.
-- -----------------------------------------------------------------------------
create policy "stock_reports_select" on public.stock_reports
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );

create policy "stock_reports_insert_own" on public.stock_reports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'open'
    and admin_note is null
    and resolved_at is null
    and public.is_my_selected_shop(shop_id)
    and public.is_approved_shop(shop_id)
    -- if a stock row is given, it must belong to the same shop
    and (stock_id is null or exists (
          select 1 from public.stock st
           where st.id = stock_id and st.shop_id = stock_reports.shop_id))
  );

create policy "stock_reports_update_admin" on public.stock_reports
  for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));


-- -----------------------------------------------------------------------------
-- voice_logs: only the shop owner (approved shop) and the Super Admin.
-- The owner may only flip "confirmed" (voice_logs_guard trigger), so the
-- daily AI-limit count can't be tampered with. No delete.
-- -----------------------------------------------------------------------------
create policy "voice_logs_select" on public.voice_logs
  for select to authenticated
  using (public.is_shop_owner(shop_id) or (select public.is_super_admin()));

create policy "voice_logs_insert_owner" on public.voice_logs
  for insert to authenticated
  with check (public.owns_shop(shop_id) and user_id = (select auth.uid()));

create policy "voice_logs_update_owner" on public.voice_logs
  for update to authenticated
  using (public.owns_shop(shop_id))
  with check (public.owns_shop(shop_id));
