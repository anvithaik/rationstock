import { z } from "zod";

import { CARD_TYPES, ITEM_UNITS } from "@/lib/constants";
import { STOCK_STATUSES } from "@/lib/validations/stock";
import { QUANTITY_MODES } from "@/lib/voice/parse-rules";

/** Spec: at most 500 characters of text per request. */
export const VOICE_TEXT_LIMIT = 500;

export const VOICE_LANGUAGES = ["ml-IN", "en-IN"] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];

/** What the voice page sends to the rules parser and to /api/voice/parse. */
export const voiceParseRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, { error: "Say or type the stock first" })
    .max(VOICE_TEXT_LIMIT, {
      error: `Keep it under ${VOICE_TEXT_LIMIT} characters`,
    }),
  language: z.enum(VOICE_LANGUAGES),
  defaultCard: z.enum(CARD_TYPES),
});
export type VoiceParseRequest = z.input<typeof voiceParseRequestSchema>;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * ONE update from the AI. Checked entry by entry: anything invalid is
 * DROPPED (spec), never saved. Item ids are checked against the real list
 * separately.
 */
export const aiUpdateSchema = z.object({
  card_type: z.enum(CARD_TYPES),
  item_id: z.string(),
  quantity: z.number().min(0).max(99_999_999).nullable(),
  // Missing (older answers) = "set", the safe default.
  mode: z.enum(QUANTITY_MODES).default("set"),
  unit: z.enum(ITEM_UNITS).nullable(),
  status: z.enum(STOCK_STATUSES),
  expected_date: z.string().regex(DATE_REGEX).nullable(),
});

/** The AI's whole answer: only `updates` matters. */
export const aiResponseSchema = z.object({
  updates: z.array(z.unknown()).max(100),
});
