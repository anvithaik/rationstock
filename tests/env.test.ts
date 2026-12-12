import { describe, expect, it } from "vitest";

import { parseEnv, publicEnvSchema, supabaseEnvSchema } from "@/lib/env";
import { serverEnvSchema, supabaseAdminEnvSchema } from "@/lib/env.server";

const validPublic = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "vapid-public",
};

const validServer = {
  ...validPublic,
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
  GEMINI_API_KEY: "gemini-key",
  GEMINI_MODEL: "gemini-flash",
  VAPID_PRIVATE_KEY: "vapid-private",
  VAPID_SUBJECT: "mailto:admin@example.com",
  CRON_SECRET: "0123456789abcdef0123",
};

describe("env validation", () => {
  it("accepts a complete public env", () => {
    expect(parseEnv(publicEnvSchema, validPublic)).toEqual(validPublic);
  });

  it("names every missing variable in the error message", () => {
    expect(() => parseEnv(publicEnvSchema, {})).toThrowError(
      /NEXT_PUBLIC_SUPABASE_URL[\s\S]*NEXT_PUBLIC_SUPABASE_ANON_KEY/,
    );
  });

  it("rejects a Supabase URL that is not a URL", () => {
    expect(() =>
      parseEnv(publicEnvSchema, {
        ...validPublic,
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
      }),
    ).toThrowError(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("defaults AI_DAILY_LIMIT_PER_SHOP to 20 and coerces strings", () => {
    expect(parseEnv(serverEnvSchema, validServer).AI_DAILY_LIMIT_PER_SHOP).toBe(
      20,
    );
    expect(
      parseEnv(serverEnvSchema, {
        ...validServer,
        AI_DAILY_LIMIT_PER_SHOP: "5",
      }).AI_DAILY_LIMIT_PER_SHOP,
    ).toBe(5);
  });

  it("GEMINI_VISION_MODEL is optional: missing or empty -> gemini-3.5-flash", () => {
    expect(parseEnv(serverEnvSchema, validServer).GEMINI_VISION_MODEL).toBe(
      "gemini-3.5-flash",
    );
    expect(
      parseEnv(serverEnvSchema, { ...validServer, GEMINI_VISION_MODEL: "  " })
        .GEMINI_VISION_MODEL,
    ).toBe("gemini-3.5-flash");
    expect(
      parseEnv(serverEnvSchema, {
        ...validServer,
        GEMINI_VISION_MODEL: "gemini-x",
      }).GEMINI_VISION_MODEL,
    ).toBe("gemini-x");
  });

  it("requires VAPID_SUBJECT to be mailto: or https://", () => {
    expect(() =>
      parseEnv(serverEnvSchema, { ...validServer, VAPID_SUBJECT: "me@x.com" }),
    ).toThrowError(/VAPID_SUBJECT/);
  });

  it("rejects a short CRON_SECRET", () => {
    expect(() =>
      parseEnv(serverEnvSchema, { ...validServer, CRON_SECRET: "short" }),
    ).toThrowError(/CRON_SECRET/);
  });
});

describe("env error messages", () => {
  it('says "is missing" for unset variables', () => {
    expect(() => parseEnv(publicEnvSchema, {})).toThrowError(
      /NEXT_PUBLIC_SUPABASE_ANON_KEY: is missing/,
    );
    expect(() => parseEnv(publicEnvSchema, {})).toThrowError(
      /NEXT_PUBLIC_SUPABASE_URL: is missing/,
    );
  });

  it("reports a missing CRON_SECRET only once", () => {
    const { CRON_SECRET: _omit, ...withoutCron } = validServer;
    void _omit;
    try {
      parseEnv(serverEnvSchema, withoutCron);
      expect.unreachable("should have thrown");
    } catch (error) {
      const message = (error as Error).message;
      expect(message.match(/CRON_SECRET/g)).toHaveLength(1);
      expect(message).toContain("CRON_SECRET: is missing");
    }
  });
});

describe("Supabase-only env checks", () => {
  it("login works without later-phase variables (e.g. VAPID)", () => {
    const onlySupabase = {
      NEXT_PUBLIC_SUPABASE_URL: validPublic.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: validPublic.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    };
    expect(parseEnv(supabaseEnvSchema, onlySupabase)).toEqual(onlySupabase);
  });

  it("still fails when the Supabase key is missing", () => {
    expect(() =>
      parseEnv(supabaseEnvSchema, {
        NEXT_PUBLIC_SUPABASE_URL: validPublic.NEXT_PUBLIC_SUPABASE_URL,
      }),
    ).toThrowError(/NEXT_PUBLIC_SUPABASE_ANON_KEY: is missing/);
  });

  it("admin client needs only the URL and service role key", () => {
    const adminOnly = {
      NEXT_PUBLIC_SUPABASE_URL: validServer.NEXT_PUBLIC_SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: validServer.SUPABASE_SERVICE_ROLE_KEY,
    };
    expect(parseEnv(supabaseAdminEnvSchema, adminOnly)).toEqual(adminOnly);
  });
});
