-- =============================================================================
-- Phase 5: "followers" on the shop dashboard = customers who chose this shop.
--
-- RLS lets a shop owner read only THEIR OWN profile, never their customers'
-- (privacy). This SECURITY DEFINER function returns just a NUMBER — no names,
-- no emails — and only to the shop's owner or the Super Admin (others get null).
-- =============================================================================

create or replace function public.shop_follower_count(p_shop_id uuid)
returns integer
language sql stable security definer set search_path = public
as $$
  select case
           when public.is_shop_owner(p_shop_id) or public.is_super_admin() then
             (select count(*)::int
                from public.profiles p
               where p.selected_shop_id = p_shop_id
                 and p.role = 'user')
         end;
$$;

revoke execute on function public.shop_follower_count(uuid) from public, anon;
grant execute on function public.shop_follower_count(uuid) to authenticated;
