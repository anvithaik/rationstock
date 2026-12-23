import { describe, expect, it } from "vitest";

import { cardTypeLabel } from "@/lib/constants";
import { isLanguage } from "@/lib/i18n/config";
import { en } from "@/lib/i18n/en";
import { ml } from "@/lib/i18n/ml";
import { createT, interpolate } from "@/lib/i18n/translate";
import {
  customerOnboardingSchema,
  reviewSchema,
} from "@/lib/validations/customer";
import { complaintSchema } from "@/lib/validations/help";
import { timeAgo, updatedAgo } from "@/lib/utils/freshness";
import { describeOpenStatus } from "@/lib/utils/open-status";

/** Every "a.b.c" key with its text. */
function flatten(node: object, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === "string") out.set(`${prefix}${key}`, value);
    else
      for (const [k, v] of flatten(value as object, `${prefix}${key}.`))
        out.set(k, v);
  }
  return out;
}

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  const enKeys = flatten(en);
  const mlKeys = flatten(ml);

  it("Malayalam has exactly the English keys", () => {
    expect([...mlKeys.keys()].sort()).toEqual([...enKeys.keys()].sort());
  });

  it("no Malayalam text is empty", () => {
    for (const [key, text] of mlKeys) {
      expect(text.trim(), key).not.toBe("");
    }
  });

  it("both languages use the same {placeholders}", () => {
    for (const [key, text] of enKeys) {
      expect(placeholders(mlKeys.get(key) ?? ""), key).toEqual(
        placeholders(text),
      );
    }
  });
});

describe("t()", () => {
  it("translates and fills in {names}", () => {
    expect(createT("en")("home.hello", { name: "Anu" })).toBe("Hello, Anu!");
    expect(createT("ml")("home.hello", { name: "Anu" })).toBe(
      ml.home.hello.replace("{name}", "Anu"),
    );
  });

  it("knows its language", () => {
    expect(createT("ml").lang).toBe("ml");
  });

  it("maybe(): translates keys, leaves other text alone", () => {
    const t = createT("ml");
    expect(t.maybe("validation.place")).toBe(ml.validation.place);
    expect(t.maybe("Server said no")).toBe("Server said no");
    expect(t.maybe("validation")).toBe("validation"); // a section, not a text
  });

  it("interpolate() keeps unknown {names}", () => {
    expect(interpolate("{a} and {b}", { a: 1 })).toBe("1 and {b}");
    expect(interpolate("no vars")).toBe("no vars");
  });

  it("isLanguage()", () => {
    expect(isLanguage("ml")).toBe(true);
    expect(isLanguage("hi")).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });
});

describe("Zod messages are keys", () => {
  const t = createT("en");
  const firstMessage = (result: { success: boolean; error?: unknown }) =>
    (result.error as { issues: { message: string }[] }).issues[0]!.message;

  it("customer onboarding", () => {
    const result = customerOnboardingSchema.safeParse({
      cardType: "PHH",
      district: "Kollam",
      place: "",
      phone: "",
      lat: null,
      lng: null,
      preferredLanguage: "ml",
    });
    const message = firstMessage(result);
    expect(message).toBe("validation.place");
    expect(t.maybe(message)).toBe("Enter your place (town or village)");
  });

  it("review and complaint", () => {
    expect(
      firstMessage(reviewSchema.safeParse({ rating: 0, comment: "" })),
    ).toBe("validation.stars");
    expect(firstMessage(complaintSchema.safeParse({ message: "hi" }))).toBe(
      "validation.complaintMin",
    );
  });
});

describe("dates and status in Malayalam", () => {
  const now = new Date("2026-12-19T12:00:00+05:30");
  const ago = (minutes: number) =>
    new Date(now.getTime() - minutes * 60_000).toISOString();

  it("timeAgo in English is unchanged", () => {
    expect(timeAgo(ago(180), now)).toBe("3 hours ago");
    expect(updatedAgo(ago(180), now)).toBe("Updated 3 hours ago");
  });

  it("timeAgo in Malayalam", () => {
    expect(timeAgo(ago(5), now, "ml")).toBe("5 മിനിറ്റ് മുമ്പ്");
    expect(timeAgo(ago(180), now, "ml")).toBe("3 മണിക്കൂർ മുമ്പ്");
    expect(timeAgo(ago(60 * 24 * 3), now, "ml")).toBe("3 ദിവസം മുമ്പ്");
    expect(updatedAgo(ago(180), now, "ml")).toBe(
      ml.time.updated.replace("{ago}", "3 മണിക്കൂർ മുമ്പ്"),
    );
  });

  it("open status uses the given language", () => {
    const status = {
      kind: "closed",
      why: "after-closing",
      nextOpening: null,
    } as const;
    expect(describeOpenStatus(status).text).toBe(en.openStatus.closed);
    expect(describeOpenStatus(status, createT("ml")).text).toBe(
      ml.openStatus.closed,
    );
  });

  it("card label in Malayalam keeps the code", () => {
    expect(cardTypeLabel("PHH")).toBe("PHH (BPL) — Pink card");
    expect(cardTypeLabel("PHH", "ml")).toBe("PHH (BPL) — പിങ്ക് കാർഡ്");
  });
});
