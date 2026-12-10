-- =============================================================================
-- RationStock · Migration 7: STORAGE buckets + policies
-- -----------------------------------------------------------------------------
-- A bucket is a folder in Supabase Storage. Both are PUBLIC for reading
-- (decision 5A): anyone with the image URL can view it, which is fast and
-- easy to cache offline. Nothing secret is stored here.
-- Writing is locked down:
--   * images only (jpeg, png, webp), max 2 MB — enforced by the bucket itself
--   * files must sit in a folder named after the shop's id:
--       shop-photos/<shop_id>/photo.webp
--       banners/<shop_id>/<banner>.webp
--   * only that shop's owner may upload / replace / delete them.
-- storage.foldername(name) splits "abc/photo.webp" into {'abc'}; [1] = shop id.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('shop-photos', 'shop-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('banners',     'banners',     true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;


-- shop-photos: the owner of the shop in ANY status (a pending registration
-- uploads its photo before approval).
create policy "shop_photos_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'shop-photos'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s where s.owner_id = (select auth.uid())));

create policy "shop_photos_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shop-photos'
              and (storage.foldername(name))[1] in (
                    select s.id::text from public.shops s where s.owner_id = (select auth.uid())));

create policy "shop_photos_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'shop-photos'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s where s.owner_id = (select auth.uid())))
  with check (bucket_id = 'shop-photos'
              and (storage.foldername(name))[1] in (
                    select s.id::text from public.shops s where s.owner_id = (select auth.uid())));

create policy "shop_photos_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'shop-photos'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s where s.owner_id = (select auth.uid())));


-- banners: only the owner of an APPROVED shop.
create policy "banners_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'banners'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s
                where s.owner_id = (select auth.uid()) and s.status = 'approved'));

create policy "banners_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'banners'
              and (storage.foldername(name))[1] in (
                    select s.id::text from public.shops s
                     where s.owner_id = (select auth.uid()) and s.status = 'approved'));

create policy "banners_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'banners'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s
                where s.owner_id = (select auth.uid()) and s.status = 'approved'))
  with check (bucket_id = 'banners'
              and (storage.foldername(name))[1] in (
                    select s.id::text from public.shops s
                     where s.owner_id = (select auth.uid()) and s.status = 'approved'));

create policy "banners_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'banners'
         and (storage.foldername(name))[1] in (
               select s.id::text from public.shops s
                where s.owner_id = (select auth.uid()) and s.status = 'approved'));
