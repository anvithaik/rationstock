-- =============================================================================
-- Shop board, step 1 (decisions of 2026-12-12, from a photo of a real Kerala
-- ration shop board):
--
--  1. The board's rice row is "അരി (പുഴുക്കലരി)" and "മട്ട അരി" is a
--     separate row. The seed had it the other way round (പുഴുക്കലരി /
--     boiled rice under Matta), so voice said "പുഴുക്കലരി" -> Matta.
--     Fix the names and move those keywords to Rice.
--  2. New item "Special distribution" (സ്പെഷ്യൽ വിതരണം): a monthly extra
--     (e.g. an Onam kit). Each shop writes what it is this month in
--     shops.special_distribution_note; customers see it next to the item.
--     items.is_special marks the item that shows this note.
--
-- Like any item added later, existing shops get its stock rows when the
-- owner first saves it (decision 3B); approve_shop() adds it for new shops.
-- =============================================================================

-- 1. Rice = boiled rice (പുഴുക്കലരി); Matta = matta / red rice only.
update public.items
   set name_en  = 'Rice (Boiled rice)',
       name_ml  = 'അരി (പുഴുക്കലരി)',
       keywords = array['rice', 'ari', 'arri', 'boiled rice', 'puzhukkalari',
                        'puzhukkal ari', 'അരി', 'പുഴുക്കലരി', 'പുഴുക്കൽ അരി']
 where name_en = 'Rice';

update public.items
   set name_en  = 'Matta rice',
       name_ml  = 'മട്ട അരി',
       keywords = array['matta rice', 'matta', 'matta ari', 'kuthari',
                        'kuthu ari', 'red rice', 'കുത്തരി', 'മട്ട', 'മട്ട അരി']
 where name_en = 'Matta rice (Boiled rice)';

-- 2. Special distribution.
alter table public.items
  add column if not exists is_special boolean not null default false;

comment on column public.items.is_special is
  'Shows the shop''s special_distribution_note next to its name (board row "സ്പെഷ്യൽ വിതരണം").';

insert into public.items (name_en, name_ml, default_unit, keywords, sort_order, is_special)
values ('Special distribution', 'സ്പെഷ്യൽ വിതരണം', 'kg',
        array['special distribution', 'special', 'special vitharanam',
              'സ്പെഷ്യൽ', 'സ്പെഷ്യൽ വിതരണം', 'പ്രത്യേക വിതരണം'],
        8, true)
on conflict (name_en) do nothing;

alter table public.shops
  add column if not exists special_distribution_note text
    check (char_length(special_distribution_note) <= 60);

comment on column public.shops.special_distribution_note is
  'What the "Special distribution" item is this month, e.g. "Onam kit". Written by the owner.';
