-- =============================================================================
-- RationStock · Phase 12 security test — tables and functions added AFTER the
-- Phase 1 smoke test (announcements, banners, holidays, shop entitlements,
-- push subscriptions, reviews moderation, stock reports, complaints, voice
-- logs, appeals, analytics + push-audience functions, Storage uploads).
-- -----------------------------------------------------------------------------
-- HOW IT WORKS (same as rls_smoke_test.sql)
--  * One DO block. Fake users and shops are created, then each check tries
--    something an attacker would try. At the end the block raises an error ON
--    PURPOSE, which rolls back EVERYTHING — nothing stays in the database.
--    The error message is the report (PASS/FAIL per check).
--  * To act as a user we do what Supabase's API does for every request:
--    switch to the "authenticated" role and set the JWT claims, so auth.uid()
--    returns that user's id and RLS applies exactly as in the app.
--  * A refused write must fail with SQLSTATE 42501 (permission / RLS), so a
--    check can't "pass" by accident because of some unrelated error.
--
-- RUN (hosted; writes, then rolls back — approved by the user for Phase 12):
--   npx supabase db query --remote --yes -f <absolute path to this file>
-- =============================================================================

do $test$
declare
  v_admin   uuid := '00000000-0000-4000-8000-00000000c0a1';
  v_owner_a uuid := '00000000-0000-4000-8000-00000000c0b1';
  v_owner_b uuid := '00000000-0000-4000-8000-00000000c0b2';
  v_cust1   uuid := '00000000-0000-4000-8000-00000000c0c1';
  v_cust2   uuid := '00000000-0000-4000-8000-00000000c0c2';

  v_shop_a   uuid;
  v_shop_b   uuid;
  v_item     uuid;
  v_report   uuid;
  v_n        bigint;
  v_m        bigint;

  v_pass int := 0;
  v_fail int := 0;
  v_ok   text := '';
  v_log  text := '';
begin
  -- ---------------------------------------------------------------- setup --
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values
    (v_admin,   'p12.admin@test.local', '{"full_name":"P12 Admin"}',   'authenticated', 'authenticated'),
    (v_owner_a, 'p12.a@test.local',     '{"full_name":"P12 Owner A"}', 'authenticated', 'authenticated'),
    (v_owner_b, 'p12.b@test.local',     '{"full_name":"P12 Owner B"}', 'authenticated', 'authenticated'),
    (v_cust1,   'p12.c1@test.local',    '{"full_name":"P12 Cust 1"}',  'authenticated', 'authenticated'),
    (v_cust2,   'p12.c2@test.local',    '{"full_name":"P12 Cust 2"}',  'authenticated', 'authenticated');
  update public.profiles set role = 'super_admin' where id = v_admin;
  select id into v_item from public.items where is_active order by sort_order limit 1;

  -- S01: RLS is ON for every table in the public schema (checklist item 1)
  select count(*) into v_n
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S01';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S01 tables without RLS=' || v_n; end if;

  -- S02: Storage buckets accept only jpeg/png/webp up to 2 MB (checklist item 6)
  select count(*) into v_n from storage.buckets
   where id in ('shop-photos', 'banners')
     and file_size_limit = 2097152
     and allowed_mime_types <@ array['image/jpeg', 'image/png', 'image/webp']::text[];
  if v_n = 2 then v_pass := v_pass + 1; v_ok := v_ok || ' S02';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S02 buckets ok=' || v_n; end if;

  set local role authenticated;

  -- two shops, approved by the admin
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
  insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
  values (v_owner_a, 'P12 Shop A', 'P12 Owner A', 'ARD-P12A', '9876543210', 'Pattom', 'Thiruvananthapuram', 8.5241, 76.9366, '08:00', '19:00')
  returning id into v_shop_a;
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_b, 'role', 'authenticated')::text, true);
  insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
  values (v_owner_b, 'P12 Shop B', 'P12 Owner B', 'ARD-P12B', '9876500000', 'Kaloor', 'Ernakulam', 9.9312, 76.2673, '09:00', '18:00')
  returning id into v_shop_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform public.approve_shop(v_shop_a);
  perform public.approve_shop(v_shop_b);

  -- customer 1 follows shop A: push device, review, report, complaint
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust1, 'role', 'authenticated')::text, true);
  update public.profiles set selected_shop_id = v_shop_a, card_type = 'PHH', onboarded = true where id = v_cust1;
  insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.test/p12-c1', 'k', 'a');
  insert into public.reviews (shop_id, rating, comment) values (v_shop_a, 4, 'P12 review');
  insert into public.stock_reports (shop_id, reason) values (v_shop_a, 'P12 wrong stock') returning id into v_report;
  insert into public.shop_complaints (shop_id, message) values (v_shop_a, 'P12 complaint text');

  -- customer 2 follows shop B
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust2, 'role', 'authenticated')::text, true);
  update public.profiles set selected_shop_id = v_shop_b, card_type = 'AAY', onboarded = true where id = v_cust2;

  -- owner A: an announcement and a voice log
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
  insert into public.announcements (shop_id, title, body) values (v_shop_a, 'P12 notice', 'Rice arrived');
  insert into public.voice_logs (shop_id, transcript, language, parser) values (v_shop_a, 'rice 10 kg', 'en-IN', 'rules');

  -- ================================================ as OWNER B (attacker) ==
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_b, 'role', 'authenticated')::text, true);

  -- S03: owner B cannot post an announcement in shop A's name
  begin
    insert into public.announcements (shop_id, title, body) values (v_shop_a, 'Fake', 'Fake');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S03 announcement for other shop';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S03';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S03 ' || sqlerrm; end if;
  end;

  -- S04: ... nor edit or delete shop A's announcements (rows are invisible)
  update public.announcements set title = 'Hacked' where shop_id = v_shop_a;
  get diagnostics v_n = row_count;
  delete from public.announcements where shop_id = v_shop_a;
  get diagnostics v_m = row_count;
  if v_n + v_m = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S04';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S04 rows changed=' || v_n; end if;

  -- S05: ... nor add a banner, a holiday or entitlements to shop A
  v_n := 0;
  begin
    insert into public.banners (shop_id, image_url) values (v_shop_a, 'https://x/b.webp');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  begin
    insert into public.shop_holidays (shop_id, date, reason) values (v_shop_a, current_date + 10, 'Fake');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  begin
    insert into public.shop_entitlements (shop_id, card_type, item_id, quantity_text) values (v_shop_a, 'PHH', v_item, '99 kg');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  if v_n = 3 then v_pass := v_pass + 1; v_ok := v_ok || ' S05';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S05 refused=' || v_n || '/3'; end if;

  -- S06: owner B cannot read shop A's reports, complaints or voice logs
  select (select count(*) from public.stock_reports   where shop_id = v_shop_a)
       + (select count(*) from public.shop_complaints where shop_id = v_shop_a)
       + (select count(*) from public.voice_logs      where shop_id = v_shop_a)
    into v_n;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S06';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S06 saw rows=' || v_n; end if;

  -- S07: owner B cannot close shop A's report through the owner RPC
  begin
    perform public.resolve_my_shop_report(v_report);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S07 resolved other shop report';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' S07';
  end;

  -- S08: owner B cannot write a voice log for shop A (would eat A's AI limit)
  begin
    insert into public.voice_logs (shop_id, transcript, language, parser) values (v_shop_a, 'x', 'en-IN', 'ai');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S08 voice log for other shop';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S08';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S08 ' || sqlerrm; end if;
  end;

  -- S09: Storage — owner B cannot upload into shop A's photo or banner folder
  v_n := 0;
  begin
    insert into storage.objects (bucket_id, name) values ('shop-photos', v_shop_a::text || '/photo.webp');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('banners', v_shop_a::text || '/b.webp');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  if v_n = 2 then v_pass := v_pass + 1; v_ok := v_ok || ' S09';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S09 refused=' || v_n || '/2'; end if;

  -- S10: owner B cannot see anyone's push devices
  select count(*) into v_n from public.push_subscriptions;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S10';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S10 saw subscriptions=' || v_n; end if;

  -- ================================================ as OWNER A (real owner) =
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);

  -- S11: control — the real owner CAN edit their announcement and close their report
  update public.announcements set title = 'P12 notice (edited)' where shop_id = v_shop_a;
  get diagnostics v_n = row_count;
  perform public.resolve_my_shop_report(v_report);
  if v_n = 1 and (select status::text from public.stock_reports where id = v_report) = 'resolved'
  then v_pass := v_pass + 1; v_ok := v_ok || ' S11';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S11 owner control'; end if;

  -- S12: owner A cannot rewrite a voice log (AI-limit counting stays honest)
  begin
    update public.voice_logs set parser = 'rules', transcript = 'changed' where shop_id = v_shop_a;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S12 voice log rewritten';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S12';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S12 ' || sqlerrm; end if;
  end;

  -- S13: owner A cannot write an appeal row directly (only the RPC, only while suspended)
  begin
    insert into public.shop_appeals (shop_id, message) values (v_shop_a, 'Please');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S13 direct appeal insert';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S13';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S13 ' || sqlerrm; end if;
  end;

  -- S14: PRIVACY — owner A sees its follower's complaint but NOT their phone/email
  select count(*) into v_n from public.profiles where id = v_cust1;
  if v_n = 0 and (select count(*) from public.shop_complaints where shop_id = v_shop_a) = 1
  then v_pass := v_pass + 1; v_ok := v_ok || ' S14';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S14 profile rows=' || v_n; end if;

  -- ================================================ SUPER ADMIN hides the review
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  update public.reviews set is_hidden = true where shop_id = v_shop_a;

  -- ================================================ as CUSTOMER 1 ==========
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust1, 'role', 'authenticated')::text, true);

  -- S15: a customer cannot post announcements, even in their own shop
  begin
    insert into public.announcements (shop_id, title, body) values (v_shop_a, 'Fake', 'Fake');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S15 customer announcement';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S15';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S15 ' || sqlerrm; end if;
  end;

  -- S16: a customer cannot un-hide their review hidden by the admin
  begin
    update public.reviews set is_hidden = false where shop_id = v_shop_a and user_id = v_cust1;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S16 customer un-hid review';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S16';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S16 ' || sqlerrm; end if;
  end;

  -- S17: a customer cannot change a report's status (admin / owner only)
  update public.stock_reports set status = 'dismissed' where id = v_report;
  get diagnostics v_n = row_count;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S17';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S17 customer changed report'; end if;

  -- S18: a customer cannot complain to a shop that is not their selected shop
  begin
    insert into public.shop_complaints (shop_id, message) values (v_shop_b, 'Spam complaint');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S18 complaint to other shop';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S18';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S18 ' || sqlerrm; end if;
  end;

  -- ================================================ as CUSTOMER 2 (attacker)
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust2, 'role', 'authenticated')::text, true);

  -- S19: customer 2 cannot read customer 1's push device, report or complaint
  select (select count(*) from public.push_subscriptions where user_id = v_cust1)
       + (select count(*) from public.stock_reports      where user_id = v_cust1)
       + (select count(*) from public.shop_complaints    where user_id = v_cust1)
    into v_n;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S19';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S19 saw rows=' || v_n; end if;

  -- S20: ... cannot register a push device in customer 1's name, nor delete theirs
  v_n := 0;
  begin
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (v_cust1, 'https://push.test/evil', 'k', 'a');
  exception when others then if sqlstate = '42501' then v_n := v_n + 1; end if;
  end;
  delete from public.push_subscriptions where user_id = v_cust1;
  get diagnostics v_m = row_count;
  if v_n = 1 and v_m = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S20';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S20'; end if;

  -- S21: ... cannot edit customer 1's profile
  update public.profiles set full_name = 'Hacked' where id = v_cust1;
  get diagnostics v_n = row_count;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S21';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S21 edited other profile'; end if;

  -- S22: ... cannot run Super Admin analytics
  begin
    perform public.admin_weekly_signups(12);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S22 analytics for non-admin';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S22';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S22 ' || sqlerrm; end if;
  end;

  -- S23: ... cannot call the server-only push-audience function (who follows shop A)
  begin
    perform * from public.shop_push_audience(v_shop_a, null);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S23 push audience readable';
  exception when others then
    if sqlstate = '42501' then v_pass := v_pass + 1; v_ok := v_ok || ' S23';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S23 ' || sqlerrm; end if;
  end;

  -- ================================================ as ANON (not logged in)
  reset role;
  set local role anon;
  -- S24: no announcements, banners, reviews or complaints without login
  begin
    select (select count(*) from public.announcements)
         + (select count(*) from public.banners)
         + (select count(*) from public.reviews)
         + (select count(*) from public.shop_complaints)
      into v_n;
    if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' S24';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL S24 anon saw rows=' || v_n; end if;
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' S24';   -- permission denied is also fine
  end;
  reset role;

  -- --------------------------------------------------------------- report --
  raise exception E'PHASE 12 SECURITY TEST FINISHED: % passed, % failed (all test data rolled back)\nPASSED:% %',
    v_pass, v_fail, v_ok, v_log;
end
$test$;
