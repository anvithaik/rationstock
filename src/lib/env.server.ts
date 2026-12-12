import "server-only";

import { z } from "zod";

import { parseEnv, publicEnvSchema, requiredString } from "@/lib/env";

/**
 * Server-only environment variables (secrets).
 * The "server-only" import above makes the build FAIL if a client component
 * ever imports this file, so secrets can't leak into the browser bundle.
 */
export const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: requiredString(),
  GEMINI_API_KEY: requiredString(),
  GEMINI_MODEL: requiredString(), // e.g. a current Gemini Flash model name
  // Board photo scan only (decision 2026-12-12): gemini-3.8-flash timed out
  // on photos, gemini-3.5-flash read a real board in ~15 s. Optional: set
  // it on Vercel to change the model without a code change.
  // An empty value (copied from .env.local.example) also means "default".
  GEMINI_VISION_MODEL: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().min(1).default("gemini-3.5-flash"),
  ),
  VAPID_PRIVATE_KEY: requiredString(),
  VAPID_SUBJECT: requiredString().regex(
    /^(mailto:|https:\/\/)/,
    "must start with mailto: or https://",
  ),
  CRON_SECRET: requiredString().min(16, "must be at least 16 characters long"),
  // Env vars are always strings, so coerce "20" -> 20.
  AI_DAILY_LIMIT_PER_SHOP: z.coerce.number().int().min(0).default(20),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | undefined;

/** Returns validated server env vars. Throws a clear error if any is missing. */
export function getServerEnv(): ServerEnv {
  cachedServerEnv ??= parseEnv(serverEnvSchema, process.env);
  return cachedServerEnv;
}

/** Only what the service-role (admin) Supabase client needs. */
export const supabaseAdminEnvSchema = serverEnvSchema.pick({
  NEXT_PUBLIC_SUPABASE_URL: true,
  SUPABASE_SERVICE_ROLE_KEY: true,
});

export type SupabaseAdminEnv = z.infer<typeof supabaseAdminEnvSchema>;

let cachedSupabaseAdminEnv: SupabaseAdminEnv | undefined;

/** Validates just the Supabase URL + service role key. */
export function getSupabaseAdminEnv(): SupabaseAdminEnv {
  cachedSupabaseAdminEnv ??= parseEnv(supabaseAdminEnvSchema, process.env);
  return cachedSupabaseAdminEnv;
}

/** Only what the voice AI fallback needs (Phase 7). */
export const aiEnvSchema = serverEnvSchema.pick({
  GEMINI_API_KEY: true,
  GEMINI_MODEL: true,
  GEMINI_VISION_MODEL: true,
  AI_DAILY_LIMIT_PER_SHOP: true,
});

export type AiEnv = z.infer<typeof aiEnvSchema>;

let cachedAiEnv: AiEnv | undefined;

/** Validates just the Gemini key, models and the daily limit. */
export function getAiEnv(): AiEnv {
  cachedAiEnv ??= parseEnv(aiEnvSchema, process.env);
  return cachedAiEnv;
}

/** Only what sending Web Push needs (Phase 8) — works without the Gemini keys. */
export const pushEnvSchema = serverEnvSchema.pick({
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: true,
  VAPID_PRIVATE_KEY: true,
  VAPID_SUBJECT: true,
});

export type PushEnv = z.infer<typeof pushEnvSchema>;

let cachedPushEnv: PushEnv | undefined;

/** Validates just the VAPID key pair and subject. */
export function getPushEnv(): PushEnv {
  cachedPushEnv ??= parseEnv(pushEnvSchema, {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  });
  return cachedPushEnv;
}

/** Only the cron password (Phase 8). */
export const cronEnvSchema = serverEnvSchema.pick({ CRON_SECRET: true });

/** Validates just CRON_SECRET (checked on every cron call, so not cached). */
export function getCronSecret(): string {
  return parseEnv(cronEnvSchema, { CRON_SECRET: process.env.CRON_SECRET })
    .CRON_SECRET;
}
