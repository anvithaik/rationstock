import { z } from "zod";

/**
 * Environment variable validation (Zod).
 *
 * There are two groups of variables:
 *  - PUBLIC  (NEXT_PUBLIC_*): safe for the browser. Next.js copies their values
 *    into the client bundle at build time.
 *  - SERVER  (everything else): secrets. They live in `env.server.ts`, which
 *    imports "server-only" so it can never end up in browser code.
 *
 * This file only holds the public part, so client components may import it.
 */

/** True when a variable is not set at all (or set to an empty string). */
const isMissing = (input: unknown) => input === undefined || input === "";

/** A required non-empty string; says "is missing" instead of a Zod type error. */
export const requiredString = () =>
  z
    .string({
      error: (issue) => (isMissing(issue.input) ? "is missing" : undefined),
    })
    // `abort: true` stops further checks (e.g. a later .min(16)) when the
    // value is empty, so a missing variable is reported only once.
    .min(1, { error: "is missing", abort: true });

/** A required URL, with an example of the expected format in the error. */
export const requiredUrl = (example: string) =>
  z.url({
    error: (issue) =>
      isMissing(issue.input) ? "is missing" : `must be a URL like ${example}`,
  });

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: requiredUrl("https://<ref>.supabase.co"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: requiredString(),
  NEXT_PUBLIC_SITE_URL: requiredUrl("http://localhost:3000"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: requiredString(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Turns Zod issues into one readable message, e.g.
 * "Missing or invalid environment variables:
 *   - NEXT_PUBLIC_SUPABASE_URL: must be a URL ..."
 */
export function formatEnvError(error: z.ZodError): string {
  const lines = error.issues.map(
    (issue) => `  - ${issue.path.join(".")}: ${issue.message}`,
  );
  return [
    "Missing or invalid environment variables:",
    ...lines,
    "Copy .env.local.example to .env.local and fill in the values.",
  ].join("\n");
}

/** Validates any object against a schema and throws a clear error if it fails. */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(formatEnvError(result.error));
  }
  return result.data;
}

let cachedPublicEnv: PublicEnv | undefined;

/** Returns validated public env vars (works in browser and server code). */
export function getPublicEnv(): PublicEnv {
  if (!cachedPublicEnv) {
    // Each variable must be written out in full (not `process.env[name]`),
    // because Next.js only inlines NEXT_PUBLIC_* values it can see literally.
    cachedPublicEnv = parseEnv(publicEnvSchema, {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    });
  }
  return cachedPublicEnv;
}

/** Only the two variables the Supabase clients need. */
export const supabaseEnvSchema = publicEnvSchema.pick({
  NEXT_PUBLIC_SUPABASE_URL: true,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: true,
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

let cachedSupabaseEnv: SupabaseEnv | undefined;

/**
 * Validates just the Supabase URL + publishable key.
 * Login must keep working even before later-phase variables (e.g. the VAPID
 * key for push notifications) are filled in — the full list is still checked
 * once at startup by `instrumentation.ts`.
 */
export function getSupabaseEnv(): SupabaseEnv {
  cachedSupabaseEnv ??= parseEnv(supabaseEnvSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return cachedSupabaseEnv;
}
