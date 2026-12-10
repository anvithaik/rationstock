-- =============================================================================
-- RationStock · Migration 6: SEED common ration items
-- -----------------------------------------------------------------------------
-- keywords = words a shop owner might SAY for this item (English, Malayalam,
-- Manglish spellings, common misspellings). The voice parser (Phase 7) matches
-- the LONGEST keyword first, so "raw rice" wins over "rice".
-- Avoid colour words like "white"/"വെള്ള": they mean a CARD type to the parser.
-- The Super Admin can add more items and keywords later.
-- `on conflict do nothing` makes this safe to run twice.
-- =============================================================================

insert into public.items (name_en, name_ml, default_unit, keywords, sort_order) values
  ('Rice', 'അരി', 'kg',
    array['rice', 'ari', 'arri', 'അരി'], 1),

  ('Raw rice (Pachari)', 'പച്ചരി', 'kg',
    array['raw rice', 'pachari', 'pacharri', 'pachchari', 'pacha ari', 'pacha rice',
          'പച്ചരി', 'പച്ച അരി'], 2),

  ('Matta rice (Boiled rice)', 'പുഴുക്കലരി / കുത്തരി', 'kg',
    array['matta rice', 'matta', 'boiled rice', 'puzhukkalari', 'puzhukkal ari',
          'kuthari', 'kuthu ari', 'red rice',
          'പുഴുക്കലരി', 'പുഴുക്കൽ അരി', 'കുത്തരി', 'മട്ട', 'മട്ട അരി'], 3),

  ('Wheat', 'ഗോതമ്പ്', 'kg',
    array['wheat', 'gothambu', 'gothamb', 'godhambu', 'gotambu', 'ഗോതമ്പ്', 'ഗോതമ്പു'], 4),

  ('Atta (Wheat flour)', 'ആട്ട', 'kg',
    array['atta', 'aatta', 'ata', 'wheat flour', 'atta podi', 'ആട്ട', 'ആട്ടപ്പൊടി',
          'ഗോതമ്പ് പൊടി'], 5),

  ('Sugar', 'പഞ്ചസാര', 'kg',
    array['sugar', 'panchasara', 'panjasara', 'panchara', 'പഞ്ചസാര'], 6),

  ('Kerosene', 'മണ്ണെണ്ണ', 'litre',
    array['kerosene', 'kerosine', 'karosin', 'mannenna', 'manenna', 'manna enna',
          'മണ്ണെണ്ണ'], 7)
on conflict (name_en) do nothing;
