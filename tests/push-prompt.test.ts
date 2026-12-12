import { describe, expect, it } from "vitest";

import {
  PUSH_CARD_SNOOZE_DAYS,
  isSnoozed,
  shouldAutoEnable,
  snoozeUntil,
} from "@/lib/push/prompt";

const now = new Date("2026-12-12T10:00:00.000Z");

describe("Home card 'Later' snooze", () => {
  it("hides the card for the snooze period, then shows it again", () => {
    const until = snoozeUntil(now);
    expect(until).toBe("2026-12-19T10:00:00.000Z");
    expect(PUSH_CARD_SNOOZE_DAYS).toBe(7);
    expect(isSnoozed(until, new Date("2026-12-18T09:59:00.000Z"))).toBe(true);
    expect(isSnoozed(until, new Date("2026-12-19T10:00:00.000Z"))).toBe(false);
  });

  it("treats a missing or broken value as not snoozed", () => {
    expect(isSnoozed(null, now)).toBe(false);
    expect(isSnoozed("", now)).toBe(false);
    expect(isSnoozed("not-a-date", now)).toBe(false);
  });
});

describe("auto ON", () => {
  it("subscribes by itself only when already allowed and not subscribed", () => {
    expect(
      shouldAutoEnable({
        permission: "granted",
        subscribed: false,
        optedOut: false,
      }),
    ).toBe(true);
  });

  it("never asks for permission by itself", () => {
    expect(
      shouldAutoEnable({
        permission: "default",
        subscribed: false,
        optedOut: false,
      }),
    ).toBe(false);
    expect(
      shouldAutoEnable({
        permission: "denied",
        subscribed: false,
        optedOut: false,
      }),
    ).toBe(false);
  });

  it("respects someone who switched it off on this device", () => {
    expect(
      shouldAutoEnable({
        permission: "granted",
        subscribed: false,
        optedOut: true,
      }),
    ).toBe(false);
  });

  it("does nothing when already subscribed", () => {
    expect(
      shouldAutoEnable({
        permission: "granted",
        subscribed: true,
        optedOut: false,
      }),
    ).toBe(false);
  });
});
