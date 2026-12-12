import { NextResponse } from "next/server";

import { readBoardWithGemini } from "@/lib/board/gemini-board";
import { getCurrentUser } from "@/lib/auth/session";
import { getMyShop } from "@/lib/data/shops";
import { aiCallsLeftToday, getVoiceItems } from "@/lib/data/voice";
import { createClient } from "@/lib/supabase/server";

/**
 * Reading a photo takes ~15 s, sometimes with one retry; allow up to 60 s
 * (Vercel's default can be shorter).
 */
export const maxDuration = 60;

/** The browser shrinks the photo first; this is only a safety net. */
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * POST /api/board/scan — board photo scan (board Step 4).
 * A route, not a server action: a photo can be bigger than the 1 MB
 * server action limit. Same rules as /api/voice/parse: only the owner of
 * an APPROVED shop; the SAME daily AI limit (decision); every attempt is
 * logged in voice_logs (input 'photo'). The photo is never stored.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }
  const shop = user.role === "shop_admin" ? await getMyShop(user.id) : null;
  if (!shop || shop.status !== "approved") {
    return NextResponse.json({ message: "Not allowed." }, { status: 403 });
  }

  let photo: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("photo");
    photo = value instanceof File ? value : null;
  } catch {
    photo = null;
  }
  if (!photo || !PHOTO_TYPES.includes(photo.type)) {
    return NextResponse.json(
      { message: "Please choose a photo (JPG, PNG or WebP)." },
      { status: 400 },
    );
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { message: "The photo is too big. Please try another one." },
      { status: 400 },
    );
  }

  if ((await aiCallsLeftToday(shop.id)) <= 0) {
    return NextResponse.json(
      {
        message:
          "Today's AI limit for your shop is used up. Please update the stock by hand.",
        aiLeft: 0,
      },
      { status: 429 },
    );
  }

  const items = await getVoiceItems();
  const outcome = await readBoardWithGemini(
    {
      base64: Buffer.from(await photo.arrayBuffer()).toString("base64"),
      mimeType: photo.type,
    },
    items,
  );

  // Log every attempt (it also counts towards the daily limit).
  const supabase = await createClient();
  const { data: log } = await supabase
    .from("voice_logs")
    .insert({
      shop_id: shop.id,
      user_id: user.id,
      transcript: "[board photo]",
      parsed_json: outcome.ok ? outcome.reading : { error: outcome.reason },
      parser: "ai",
      input: "photo",
    })
    .select("id")
    .single();

  const aiLeft = await aiCallsLeftToday(shop.id);
  if (!outcome.ok) {
    return NextResponse.json(
      {
        message:
          outcome.reason === "busy"
            ? "AI is busy. Please try again in a minute."
            : "Couldn't read the photo. Please try again.",
        aiLeft,
      },
      { status: 503 },
    );
  }
  return NextResponse.json({
    reading: outcome.reading,
    logId: log?.id ?? null,
    aiLeft,
  });
}
