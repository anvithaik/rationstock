-- =============================================================================
-- RationStock · Migration 8: REALTIME for stock
-- -----------------------------------------------------------------------------
-- Supabase Realtime listens to the "supabase_realtime" publication (Postgres'
-- built-in change stream). Adding "stock" makes every insert/update of a stock
-- row reach subscribed browsers within about a second, so the customer's home
-- page updates live. Realtime respects RLS: a user only receives changes to
-- rows they are allowed to SELECT.
-- =============================================================================

alter publication supabase_realtime add table public.stock;
