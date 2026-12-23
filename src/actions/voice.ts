"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { todayIST } from "@/lib/data/stock";
import { writeStockRows, type StockSaveResult } from "@/lib/data/stock-write";
import { aiCallsLeftToday, getVoiceItems } from "@/lib/data/voice";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { StockRowInput } from "@/lib/validations/stock";
import {
  voiceParseRequestSchema,
  type VoiceParseRequest,
} from "@/lib/validations/voice";
import { parseRules, type ParseResult } from "@/lib/voice/parse-rules";

/**
 * Step 2 of the voice pipeline: the free rule-based parser, run on the
 * server (it needs the item keywords) and logged in voice_logs.
 */
export async function parseVoiceWithRules(
  input: VoiceParseRequest,
): Promise<
  ActionResult<{ result: ParseResult; logId: string | null; aiLeft: number }>
> {
  const t = await getT();
  const parsed = voiceParseRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(
        parsed.error.issues[0]?.message ?? "owner.act.checkText",
      ),
    };
  }
  const shop = await requireMyApprovedShop();
  const items = await getVoiceItems();
  const result = parseRules(parsed.data.text, {
    items,
    defaultCard: parsed.data.defaultCard,
    today: todayIST(),
  });

  const supabase = await createClient();
  const { data: log } = await supabase
    .from("voice_logs")
    .insert({
      shop_id: shop.id,
      user_id: shop.owner_id,
      transcript: parsed.data.text,
      language: parsed.data.language,
      parsed_json: result,
      parser: "rules",
    })
    .select("id")
    .single();

  return {
    ok: true,
    data: {
      result,
      logId: log?.id ?? null,
      aiLeft: await aiCallsLeftToday(shop.id),
    },
  };
}

/**
 * Step 4: "Confirm & Save" — the same stock write as the manual grid, with
 * source = 'voice', then voice_logs.confirmed = true.
 */
export async function saveVoiceStock(
  rows: StockRowInput[],
  logId: string | null,
): Promise<StockSaveResult> {
  const shop = await requireMyApprovedShop();
  const result = await writeStockRows(shop.id, rows, "voice");
  if (!result.ok) return result;

  if (logId && z.uuid().safeParse(logId).success) {
    const supabase = await createClient();
    // voice_logs_guard lets the owner change ONLY this flag.
    await supabase
      .from("voice_logs")
      .update({ confirmed: true })
      .eq("id", logId)
      .eq("shop_id", shop.id);
  }
  return result;
}
