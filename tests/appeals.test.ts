import { describe, expect, it } from "vitest";

import { normalizeIndianPhone } from "@/lib/support";
import { appealReplySchema, appealSchema } from "@/lib/validations/appeal";

describe("normalizeIndianPhone", () => {
  it("adds 91 to a 10-digit number", () => {
    expect(normalizeIndianPhone("9847012345")).toBe("919847012345");
  });
  it("keeps +91 numbers and drops spaces and dashes", () => {
    expect(normalizeIndianPhone("+91 98470-12345")).toBe("919847012345");
  });
  it("returns null for empty or wrong numbers", () => {
    expect(normalizeIndianPhone(undefined)).toBeNull();
    expect(normalizeIndianPhone("")).toBeNull();
    expect(normalizeIndianPhone("12345")).toBeNull();
  });
});

describe("appealSchema", () => {
  it("needs 10 to 1000 characters (after trimming)", () => {
    expect(appealSchema.safeParse({ message: "   short   " }).success).toBe(
      false,
    );
    expect(
      appealSchema.safeParse({ message: "I fixed the stock updates." }).success,
    ).toBe(true);
    expect(appealSchema.safeParse({ message: "x".repeat(1001) }).success).toBe(
      false,
    );
  });
});

describe("appealReplySchema", () => {
  const appealId = "8f14e45f-ceea-467f-a8a5-1d2c3b4a5f60";
  it("needs a valid id and a reply of at least 3 characters", () => {
    expect(appealReplySchema.safeParse({ appealId, reply: "ok" }).success).toBe(
      false,
    );
    expect(
      appealReplySchema.safeParse({ appealId, reply: "Update daily." }).success,
    ).toBe(true);
    expect(
      appealReplySchema.safeParse({ appealId: "nope", reply: "Update daily." })
        .success,
    ).toBe(false);
  });
});
