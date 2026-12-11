import "server-only";

import { getAiEnv } from "@/lib/env.server";
import { todayIST } from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import type { VoiceItem } from "@/lib/voice/parse-rules";

/** Active items with their voice keywords (for both parsers). */
export async function getVoiceItems(): Promise<VoiceItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, name_en, name_ml, default_unit, keywords")
    .eq("is_active", true)
    .order("sort_order");
  return (data ?? []).map((item) => ({
    ...item,
    keywords: [item.name_en, item.name_ml, ...(item.keywords ?? [])],
  }));
}

/**
 * How many AI calls are left today for this shop (spec: max 20 per day).
 * Counted from voice_logs, which the owner can't delete or rewrite
 * (no delete policy + voice_logs_guard trigger).
 */
export async function aiCallsLeftToday(shopId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("voice_logs")
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shopId)
    .eq("parser", "ai")
    .gte("created_at", `${todayIST()}T00:00:00+05:30`);
  let limit = 0;
  try {
    limit = getAiEnv().AI_DAILY_LIMIT_PER_SHOP;
  } catch {
    // Gemini not configured: the app works without AI (limit 0).
  }
  return Math.max(0, limit - (count ?? 0));
}
