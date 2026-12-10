-- =============================================================================
-- RationStock · Migration 1: ENUM types
-- -----------------------------------------------------------------------------
-- An ENUM is a column type that only allows a fixed list of values.
-- The database itself rejects anything else (e.g. role = 'hacker').
-- =============================================================================

-- Who is the logged-in person?
create type public.user_role as enum ('user', 'shop_admin', 'super_admin');

-- Kerala ration card types (see src/lib/constants.ts for display names/colours)
create type public.card_type as enum ('AAY', 'PHH', 'NPS', 'NPNS');

-- Life cycle of a shop registration
create type public.shop_status as enum ('pending', 'approved', 'rejected', 'suspended');

-- Stock state of one item for one card type at one shop
create type public.stock_status as enum ('available', 'low', 'out_of_stock', 'expected');

-- "This stock info is wrong" reports
create type public.report_status as enum ('open', 'resolved', 'dismissed');
