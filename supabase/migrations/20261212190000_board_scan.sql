-- =============================================================================
-- Board photo scan (board Step 4, 2026-12-12)
--
-- The owner photographs the shop board; Gemini (vision) reads the stock
-- table and the card-info table; the owner checks a preview and saves.
--
--  1. stock.source / stock_history.source may now be 'photo', so history
--     shows that a change came from a board scan.
--  2. voice_logs.input says what was sent to the AI: 'voice' (spoken or
--     typed text, as before) or 'photo'. Scans are logged with parser 'ai',
--     so they SHARE the voice AI daily limit (decision). The photo itself
--     is NOT stored (decision); only the AI's parsed answer is logged.
--  3. voice_logs_guard also protects the new column (the owner may still
--     change ONLY the confirmed flag).
-- =============================================================================

-- Drop the old "source in (...)" checks whatever Postgres named them.
do $$
declare
  c record;
begin
  for c in
    select con.conrelid::regclass as tbl, con.conname
      from pg_constraint con
     where con.conrelid in ('public.stock'::regclass, 'public.stock_history'::regclass)
       and con.contype = 'c'
       and pg_get_constraintdef(con.oid) like '%source%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end;
$$;

alter table public.stock
  add constraint stock_source_check check (source in ('manual', 'voice', 'photo'));
alter table public.stock_history
  add constraint stock_history_source_check check (source in ('manual', 'voice', 'photo'));

alter table public.voice_logs
  add column if not exists input text not null default 'voice'
    check (input in ('voice', 'photo'));

create or replace function public.voice_logs_guard()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if public.is_api_user()
     and (new.shop_id     is distinct from old.shop_id
       or new.user_id     is distinct from old.user_id
       or new.transcript  is distinct from old.transcript
       or new.language    is distinct from old.language
       or new.parsed_json is distinct from old.parsed_json
       or new.parser      is distinct from old.parser
       or new.input       is distinct from old.input
       or new.created_at  is distinct from old.created_at) then
    raise exception 'Only the confirmed flag of a voice log can change' using errcode = '42501';
  end if;
  return new;
end;
$$;
