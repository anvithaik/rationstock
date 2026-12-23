import { describe, expect, it } from "vitest";

import { errorDigest } from "@/lib/utils/error-digest";

describe("errorDigest (the code on the error page)", () => {
  it("reads the digest Next.js adds to a server error", () => {
    const error = Object.assign(new Error("hidden"), { digest: "3f9a12bc" });
    expect(errorDigest(error)).toBe("3f9a12bc");
  });

  it("returns null when there is no usable digest", () => {
    expect(errorDigest(new Error("client error"))).toBeNull();
    expect(errorDigest({ digest: "   " })).toBeNull();
    expect(errorDigest({ digest: 42 })).toBeNull();
  });

  it("copes with anything being thrown", () => {
    expect(errorDigest("text")).toBeNull();
    expect(errorDigest(null)).toBeNull();
    expect(errorDigest(undefined)).toBeNull();
  });
});
