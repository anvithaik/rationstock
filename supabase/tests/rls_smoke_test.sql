-- =============================================================================
-- RationStock · RLS & business-rule smoke test
-- -----------------------------------------------------------------------------
-- HOW IT WORKS
--  * Everything runs inside ONE "DO" block. At the very end the block raises
--    an error ON PURPOSE, which rolls back the whole transaction: the fake
--    users, shops and stock created here never stay in the database.
--    The error message IS the test report (PASS/FAIL per check).
--  * To act as a logged-in user we do what Supabase's API does for every
--    request: switch to the "authenticated" role and set the JWT claims, so
--    auth.uid() returns that user's id. RLS then applies exactly as in the app.
--
-- RUN (hosted, needs your approval because it writes, then rolls back):
--   npx supabase db query --remote -f <absolute path to this file>
-- =============================================================================

do $test$
declare
  -- fake users (fixed ids so the report is readable)
  v_admin    uuid := '00000000-0000-4000-8000-0000000000a1';
  v_owner_a  uuid := '00000000-0000-4000-8000-0000000000b1';
  v_owner_b  uuid := '00000000-0000-4000-8000-0000000000b2';
  v_owner_c  uuid := '00000000-0000-4000-8000-0000000000b3';
  v_customer uuid := '00000000-0000-4000-8000-0000000000c1';

  v_shop_a uuid;
  v_shop_b uuid;
  v_shop_c uuid;
  v_rice   uuid;
  v_items  int;    -- active items (8 since the board items, Phase 6)
  v_n      bigint;
  v_txt    text;
  v_bool   boolean;

  v_pass int := 0;
  v_fail int := 0;
  v_ok   text := '';   -- ids of passed checks
  v_log  text := '';   -- details of FAILED checks only
begin
  -- ---------------------------------------------------------------- setup --
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values
    (v_admin,    'admin@test.local',    '{"full_name":"Test Admin"}',    'authenticated', 'authenticated'),
    (v_owner_a,  'owner.a@test.local',  '{"full_name":"Owner A"}',       'authenticated', 'authenticated'),
    (v_owner_b,  'owner.b@test.local',  '{"full_name":"Owner B"}',       'authenticated', 'authenticated'),
    (v_owner_c,  'owner.c@test.local',  '{"full_name":"Owner C"}',       'authenticated', 'authenticated'),
    (v_customer, 'customer@test.local', '{"name":"Customer","picture":"https://x/p.png"}', 'authenticated', 'authenticated');

  -- the super admin is set manually with SQL (trusted role), like the real seed script
  update public.profiles set role = 'super_admin' where id = v_admin;
  -- Phase 12: data-independent — first active item, whatever its name now
  select id into v_rice from public.items where is_active order by sort_order limit 1;
  select count(*) into v_items from public.items where is_active;

  -- T01: profile created automatically from Google metadata
  select count(*) into v_n from public.profiles
   where id = v_customer and full_name = 'Customer' and avatar_url = 'https://x/p.png' and role = 'user';
  if v_n = 1 then v_pass := v_pass + 1; v_ok := v_ok || ' T01';  -- new login creates profile (name, photo, role=user)
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T01 new login creates profile'; end if;

  -- ======================================================= as OWNER A ======
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- T02: register a shop, trying to sneak in status = approved
  insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district,
                            lat, lng, opening_time, closing_time, lunch_break_start, lunch_break_end,
                            weekly_off, status)
  values (v_owner_a, 'Shop A', 'Owner A', ' ard-1001 ', '9876543210', 'Pattom', 'Thiruvananthapuram',
          8.5241, 76.9366, '08:00', '19:00', '13:00', '15:00', '{0}', 'approved')
  returning id into v_shop_a;
  select status::text || '|' || ard_number into v_txt from public.shops where id = v_shop_a;
  if v_txt = 'pending|ARD-1001' then v_pass := v_pass + 1; v_ok := v_ok || ' T02';  -- new shop forced to pending; ARD stored trimmed + upper-case
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T02 got ' || coalesce(v_txt, 'null'); end if;

  -- T03: a second shop for the same owner is refused
  begin
    insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
    values (v_owner_a, 'Shop A2', 'Owner A', 'ARD-1002', '9876543210', 'Pattom', 'Thiruvananthapuram', 8.52, 76.93, '08:00', '19:00');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T03 second shop was allowed';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T03';  -- only one shop per owner ( || sqlerrm || )
  end;

  -- T04: owner cannot approve own shop
  begin
    update public.shops set status = 'approved' where id = v_shop_a;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T04 owner changed own status';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T04';  -- owner cannot change shop status ( || sqlerrm || )
  end;

  -- T05: owner cannot call approve_shop()
  begin
    perform public.approve_shop(v_shop_a);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T05 owner ran approve_shop';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T05';  -- approve_shop is super-admin only ( || sqlerrm || )
  end;

  -- T06: invalid mobile number rejected by the database
  begin
    update public.shops set mobile = '12345' where id = v_shop_a;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T06 bad mobile accepted';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T06';  -- invalid mobile rejected (check constraint)
  end;

  -- ======================================================= as OWNER B ======
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_b, 'role', 'authenticated')::text, true);
  insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
  values (v_owner_b, 'Shop B', 'Owner B', 'ARD-2001', '9876500000', 'Kaloor', 'Ernakulam', 9.9312, 76.2673, '09:00', '18:00')
  returning id into v_shop_b;

  -- ======================================================= as OWNER C ======
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_c, 'role', 'authenticated')::text, true);
  insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
  values (v_owner_c, 'Shop C', 'Owner C', 'ARD-WRONG', '9876511111', 'Mavoor', 'Kozhikode', 11.2588, 75.7804, '09:00', '18:00')
  returning id into v_shop_c;

  -- ======================================================= as CUSTOMER =====
  perform set_config('request.jwt.claims', json_build_object('sub', v_customer, 'role', 'authenticated')::text, true);

  -- T07: pending shops are invisible to customers
  -- (Phase 12: only the test's own shops — production has real shops too)
  select count(*) into v_n from public.shops where id in (v_shop_a, v_shop_b, v_shop_c);
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' T07';  -- customer sees no pending shops
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T07 customer saw ' || v_n || ' shops'; end if;

  -- T08: cannot register a shop in someone else's name
  begin
    insert into public.shops (owner_id, shop_name, owner_name, ard_number, mobile, place, district, lat, lng, opening_time, closing_time)
    values (v_owner_b, 'Fake', 'X', 'ARD-9999', '9876522222', 'X', 'Kollam', 8.9, 76.6, '09:00', '18:00');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T08 shop inserted for another owner';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T08';  -- cannot register a shop for another user ( || sqlerrm || )
  end;

  -- ======================================================= as SUPER ADMIN ==
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- T09: admin cannot shortcut approval with a plain UPDATE
  begin
    update public.shops set status = 'approved' where id = v_shop_b;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T09 admin approved via UPDATE';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T09';  -- approval must use approve_shop() ( || sqlerrm || )
  end;

  perform public.approve_shop(v_shop_a);
  perform public.approve_shop(v_shop_b);

  -- T10: approve_shop -> status, role, (active items) x 4 cards stock rows
  select count(*) into v_n from public.stock where shop_id = v_shop_a and status = 'out_of_stock';
  select (s.status = 'approved' and s.approved_by = v_admin and p.role = 'shop_admin') into v_bool
    from public.shops s join public.profiles p on p.id = s.owner_id where s.id = v_shop_a;
  if v_n = v_items * 4 and v_bool then v_pass := v_pass + 1; v_ok := v_ok || ' T10';  -- approve_shop: approved, owner -> shop_admin, items x 4 stock rows
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T10 stock rows=' || v_n || ' ok=' || coalesce(v_bool::text, 'null'); end if;

  -- T11: approving twice is refused
  begin
    perform public.approve_shop(v_shop_a);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T11 approved twice';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T11';  -- only pending shops can be approved
  end;

  -- T12: reject needs a reason; then reject shop C properly
  begin
    perform public.reject_shop(v_shop_c, ' ');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T12 rejected without reason';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T12';  -- rejection requires a reason
  end;
  perform public.reject_shop(v_shop_c, 'ARD number does not match records');

  -- ======================================================= as OWNER C ======
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_c, 'role', 'authenticated')::text, true);

  -- T13: rejected owner fixes the ARD number and resubmits (decision 1A)
  update public.shops set ard_number = 'ard-3001' where id = v_shop_c;
  perform public.resubmit_shop(v_shop_c);
  select status::text || '|' || ard_number || '|' || coalesce(rejection_reason, '-') into v_txt
    from public.shops where id = v_shop_c;
  if v_txt = 'pending|ARD-3001|-' then v_pass := v_pass + 1; v_ok := v_ok || ' T13';  -- rejected shop: ARD edited, resubmitted -> pending
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T13 got ' || coalesce(v_txt, 'null'); end if;

  -- T14: once pending again, the ARD number is locked
  begin
    update public.shops set ard_number = 'ARD-3002' where id = v_shop_c;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T14 ARD changed while pending';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T14';  -- ARD locked unless rejected ( || sqlerrm || )
  end;

  -- ======================================================= as OWNER A ======
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);

  -- T15: update own stock -> history row written by the trigger
  update public.stock set quantity = 500, status = 'available', source = 'voice'
   where shop_id = v_shop_a and card_type = 'AAY' and item_id = v_rice;
  get diagnostics v_n = row_count;
  select count(*) into v_n from public.stock_history
   where shop_id = v_shop_a and new_quantity = 500 and old_status = 'out_of_stock'
     and new_status = 'available' and source = 'voice' and changed_by = v_owner_a;
  if v_n = 1 then v_pass := v_pass + 1; v_ok := v_ok || ' T15';  -- owner updates own stock; stock_history logged (voice, old->new)
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T15 history rows=' || v_n; end if;

  -- T16: SECURITY — shop A cannot edit shop B's stock (row is invisible to UPDATE)
  update public.stock set quantity = 1 where shop_id = v_shop_b;
  get diagnostics v_n = row_count;
  if v_n = 0 then v_pass := v_pass + 1; v_ok := v_ok || ' T16';  -- shop A cannot update shop B stock (0 rows changed)
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T16 changed ' || v_n || ' rows of shop B'; end if;

  -- T17: SECURITY — nor insert stock rows for shop B
  begin
    insert into public.stock (shop_id, card_type, item_id, quantity) values (v_shop_b, 'AAY', v_rice, 9);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T17 inserted stock for shop B';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T17';  -- shop A cannot insert stock for shop B ( || sqlerrm || )
  end;

  -- T18: SECURITY — cannot write stock_history directly
  begin
    insert into public.stock_history (shop_id, card_type, item_id, new_status, source)
    values (v_shop_a, 'AAY', v_rice, 'available', 'manual');
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T18 wrote stock_history directly';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T18';  -- stock_history is trigger-only ( || sqlerrm || )
  end;

  -- T19: PRIVACY — owner cannot read customers' profiles (phone/email)
  select count(*) into v_n from public.profiles;
  if v_n = 1 then v_pass := v_pass + 1; v_ok := v_ok || ' T19';  -- owner sees only own profile (no customer phone/email)
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T19 owner saw ' || v_n || ' profiles'; end if;

  -- holiday next Tuesday for the open-status tests below
  insert into public.shop_holidays (shop_id, date, reason) values (v_shop_a, '2026-12-08', 'Onam');

  -- T20: ARD number of an APPROVED shop is read-only
  begin
    update public.shops set ard_number = 'ARD-1999' where id = v_shop_a;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T20 ARD changed after approval';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T20';  -- ARD read-only after approval
  end;

  -- ======================================================= as CUSTOMER =====
  perform set_config('request.jwt.claims', json_build_object('sub', v_customer, 'role', 'authenticated')::text, true);

  -- T21: SECURITY — a user cannot make themself super admin
  begin
    update public.profiles set role = 'super_admin' where id = v_customer;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T21 user changed own role';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T21';  -- user cannot change own role ( || sqlerrm || )
  end;

  -- T22: PRIVACY — cannot read other users' profiles
  select count(*) into v_n from public.profiles;
  if v_n = 1 then v_pass := v_pass + 1; v_ok := v_ok || ' T22';  -- customer reads only own profile
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T22 customer saw ' || v_n || ' profiles'; end if;

  -- T23: customer sees approved shops (A, B) and their stock, not pending C
  select count(*) into v_n from public.shops where id in (v_shop_a, v_shop_b, v_shop_c);
  if v_n = 2 and (select count(*) from public.stock where shop_id = v_shop_a) = v_items * 4
  then v_pass := v_pass + 1; v_ok := v_ok || ' T23';  -- customer sees 2 approved shops + their stock
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T23 shops=' || v_n; end if;

  -- T24: cannot select a pending shop as "my shop"
  begin
    update public.profiles set selected_shop_id = v_shop_c where id = v_customer;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T24 selected a pending shop';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T24';  -- only approved shops can be selected
  end;

  update public.profiles set selected_shop_id = v_shop_a, card_type = 'PHH', onboarded = true
   where id = v_customer;

  -- T25: review + wrong-stock report allowed for MY shop (A) ...
  insert into public.reviews (shop_id, user_id, rating, comment) values (v_shop_a, v_customer, 5, 'Good');
  insert into public.stock_reports (shop_id, user_id, reason) values (v_shop_a, v_customer, 'Rice is finished');
  v_pass := v_pass + 1; v_ok := v_ok || ' T25';  -- review + report allowed for own selected shop

  -- T26: ... but not for another shop (decision 4A)
  begin
    insert into public.reviews (shop_id, user_id, rating) values (v_shop_b, v_customer, 1);
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T26 reviewed a shop that is not selected';
  exception when others then
    v_pass := v_pass + 1; v_ok := v_ok || ' T26';  -- cannot review a shop you have not selected
  end;

  -- T27: open-status logic (A: 08:00-19:00, lunch 13:00-15:00, Sunday off, holiday Tue 8 Dec)
  if     public.shop_is_open_now(v_shop_a, '2026-12-07 10:00+05:30')          -- Mon morning: open
     and public.shop_is_open_now(v_shop_a, '2026-12-07 08:00+05:30')          -- opening minute: open
     and not public.shop_is_open_now(v_shop_a, '2026-12-07 14:00+05:30')      -- lunch: closed
     and not public.shop_is_open_now(v_shop_a, '2026-12-07 19:00+05:30')      -- closing time: closed
     and not public.shop_is_open_now(v_shop_a, '2026-12-06 10:00+05:30')      -- Sunday: closed
     and not public.shop_is_open_now(v_shop_a, '2026-12-08 10:00+05:30')      -- holiday: closed
     and public.shop_is_open_now(v_shop_a, '2026-12-07 04:30+00:00')          -- = 10:00 IST: open
  then v_pass := v_pass + 1; v_ok := v_ok || ' T27';  -- shop_is_open_now: hours, lunch, weekly off, holiday, IST conversion
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T27 shop_is_open_now'; end if;

  -- T28: nearby_shops (Haversine) — near Pattom: A only; Kochi is ~170 km away
  select count(*), min(distance_km) into v_n, v_txt from public.nearby_shops(8.53, 76.94, 10);
  if v_n = 1 and v_txt::numeric < 2
     and (select count(*) from public.nearby_shops(8.53, 76.94, 100)) = 1
     and (select round(distance_km) from public.nearby_shops(9.93, 76.27, 5) limit 1) = 0
  then v_pass := v_pass + 1; v_ok := v_ok || ' T28';  -- nearby_shops returns nearest approved shops with distance
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T28 nearby count=' || v_n || ' min=' || coalesce(v_txt, 'null'); end if;

  -- T29: customer cannot read stock history or voice logs
  if (select count(*) from public.stock_history) = 0 and (select count(*) from public.voice_logs) = 0
  then v_pass := v_pass + 1; v_ok := v_ok || ' T29';  -- customer cannot read stock_history / voice_logs
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T29'; end if;

  -- ======================================================= SUSPEND =========
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  -- (Phase 12 fix: a reason is required since Phase 4 — use the app's RPC)
  perform public.suspend_shop(v_shop_a, 'Phase 12 security test');

  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
  update public.stock set quantity = 1 where shop_id = v_shop_a;
  get diagnostics v_n = row_count;

  perform set_config('request.jwt.claims', json_build_object('sub', v_customer, 'role', 'authenticated')::text, true);
  -- T30: suspended shop hidden from customers; its owner can't edit stock (2A)
  if v_n = 0 and (select count(*) from public.shops where id = v_shop_a) = 0
  then v_pass := v_pass + 1; v_ok := v_ok || ' T30';  -- suspended shop hidden; owner cannot edit stock
  else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T30 stock rows changed=' || v_n; end if;

  -- ======================================================= as ANON =========
  reset role;
  set local role anon;
  -- T31: not logged in -> no stock, but item list is public
  begin
    perform 1 from public.stock limit 1;
    v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T31 anon read stock';
  exception when others then
    if (select count(*) from public.items where is_active) = v_items
    then v_pass := v_pass + 1; v_ok := v_ok || ' T31';  -- anon: stock denied, item list readable
    else v_fail := v_fail + 1; v_log := v_log || E'\nFAIL T31 anon item count'; end if;
  end;

  reset role;

  -- --------------------------------------------------------------- report --
  -- Raising an error rolls back EVERYTHING above. The message is the report.
  -- (Kept short: the API cuts error messages at about 1 KB.)
  raise exception E'RLS SMOKE TEST FINISHED: % passed, % failed (all test data rolled back)\nPASSED:% %',
    v_pass, v_fail, v_ok, v_log;
end
$test$;
