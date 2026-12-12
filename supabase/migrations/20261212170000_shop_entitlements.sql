-- =============================================================================
-- Card info per shop (board Step 2, 2026-12-12)
--
-- A real ration shop board shows, for each card, how much of each item the
-- card gets this month and at what rate. The Super Admin's `entitlements`
-- are the state-wide DEFAULT; a shop owner can now write their own board.
--
-- Rule (decision): a card is "all or nothing" per shop.
--   - the shop has saved at least one row for AAY -> AAY customers see ONLY
--     the shop's rows;
--   - the shop has nothing for AAY               -> they see the admin's rows.
-- (So the owner can also say "this card gets nothing of X here".)
--
-- Free text like `entitlements` (board formats vary: "30 kg", "Free", "₹4").
-- =============================================================================

create table public.shop_entitlements (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops (id) on delete cascade,
  card_type     public.card_type not null,
  item_id       uuid not null references public.items (id) on delete cascade,
  quantity_text text check (char_length(quantity_text) <= 100),
  price_text    text check (char_length(price_text) <= 50),
  updated_at    timestamptz not null default now(),
  unique (shop_id, card_type, item_id),   -- one entry per shop + card + item
  -- an empty row means "nothing"; we delete it instead of storing it
  check (quantity_text is not null or price_text is not null)
);

create index shop_entitlements_item_idx on public.shop_entitlements (item_id);

create trigger shop_entitlements_set_updated_at
  before update on public.shop_entitlements
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- RLS: read like stock (approved shops for everyone logged in, plus the owner
-- and the Super Admin); only the owner of an APPROVED shop writes.
-- -----------------------------------------------------------------------------
-- Supabase gives new tables to anon by default; customers here are logged in.
revoke all on public.shop_entitlements from anon;
grant select, insert, update, delete on public.shop_entitlements to authenticated;
grant all on public.shop_entitlements to service_role;

alter table public.shop_entitlements enable row level security;

create policy "shop_entitlements_select" on public.shop_entitlements
  for select to authenticated
  using (
    public.is_approved_shop(shop_id)
    or public.is_shop_owner(shop_id)
    or (select public.is_super_admin())
  );

create policy "shop_entitlements_insert_owner" on public.shop_entitlements
  for insert to authenticated
  with check (public.owns_shop(shop_id));

create policy "shop_entitlements_update_owner" on public.shop_entitlements
  for update to authenticated
  using (public.owns_shop(shop_id))
  with check (public.owns_shop(shop_id));

create policy "shop_entitlements_delete_owner" on public.shop_entitlements
  for delete to authenticated
  using (public.owns_shop(shop_id));
