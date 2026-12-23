import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { getMyShop } from "@/lib/data/shops";
import { todayIST } from "@/lib/data/stock";
import { aiCallsLeftToday, getVoiceItems } from "@/lib/data/voice";
import { createClient } from "@/lib/supabase/server";
import { voiceParseRequestSchema } from "@/lib/validations/voice";
import { parseWithGemini } from "@/lib/voice/gemini";

/**
 * POST /api/voice/parse — the AI fallback (spec 8.3).
 * Only the owner of an APPROVED shop; max AI_DAILY_LIMIT_PER_SHOP calls per
 * shop per day; text max 500 characters; every attempt is logged.
 * The app keeps working without AI: on any problem the owner fills the
 * fields by hand.
 */
export async function POST(request: Request) {
  const t = await getT();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: t("owner.api.pleaseLogin") },
      { status: 401 },
    );
  }
  const shop = user.role === "shop_admin" ? await getMyShop(user.id) : null;
  if (!shop || shop.status !== "approved") {
    return NextResponse.json(
      { message: t("owner.api.notAllowed") },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: t("owner.api.invalidRequest") },
      { status: 400 },
    );
  }
  const parsed = voiceParseRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: t.maybe(
          parsed.error.issues[0]?.message ?? "owner.api.invalidRequest",
        ),
      },
      { status: 400 },
    );
  }

  if ((await aiCallsLeftToday(shop.id)) <= 0) {
    return NextResponse.json(
      {
        message: t("owner.api.voiceLimit"),
      },
      { status: 429 },
    );
  }

  const items = await getVoiceItems();
  const outcome = await parseWithGemini(parsed.data.text, {
    items,
    defaultCard: parsed.data.defaultCard,
    today: todayIST(),
  });

  // Log every attempt (it also counts towards the daily limit).
  const supabase = await createClient();
  const { data: log } = await supabase
    .from("voice_logs")
    .insert({
      shop_id: shop.id,
      user_id: user.id,
      transcript: parsed.data.text,
      language: parsed.data.language,
      parsed_json: outcome.ok
        ? { updates: outcome.updates }
        : { error: outcome.reason },
      parser: "ai",
    })
    .select("id")
    .single();

  const aiLeft = await aiCallsLeftToday(shop.id);
  if (!outcome.ok) {
    return NextResponse.json(
      { message: t("owner.voice.aiBusy"), aiLeft },
      { status: 503 },
    );
  }
  return NextResponse.json({
    updates: outcome.updates,
    logId: log?.id ?? null,
    aiLeft,
  });
}
