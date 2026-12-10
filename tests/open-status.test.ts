import { describe, expect, it } from "vitest";

import { freshnessOf, isStockStale, updatedAgo } from "@/lib/utils/freshness";
import {
  describeOpenStatus,
  getOpenStatus,
  type ShopTimings,
} from "@/lib/utils/open-status";

const shop: ShopTimings = {
  opening_time: "08:00:00",
  closing_time: "19:00:00",
  lunch_break_start: "13:00:00",
  lunch_break_end: "15:00:00",
  weekly_off: [0], // Sunday
};

/** A moment in India time (UTC+5:30). 2026-12-10 is a Thursday. */
const ist = (local: string) => new Date(`${local}+05:30`);

describe("getOpenStatus (India time)", () => {
  it("is open during working hours", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-10T10:30:00"));
    expect(status).toEqual({
      kind: "open",
      closesAt: "19:00:00",
      lunchStartsAt: "13:00:00",
    });
    expect(describeOpenStatus(status)).toEqual({
      tone: "green",
      text: "Open now · closes 7:00 PM",
    });
  });

  it("is in the lunch break", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-10T14:00:00"));
    expect(describeOpenStatus(status)).toEqual({
      tone: "amber",
      text: "Lunch break · reopens 3:00 PM",
    });
  });

  it("reopens exactly when lunch ends", () => {
    expect(getOpenStatus(shop, [], ist("2026-12-10T15:00:00")).kind).toBe(
      "open",
    );
  });

  it("is closed before opening and opens later today", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-10T07:15:00"));
    expect(describeOpenStatus(status).text).toBe(
      "Closed · opens today 8:00 AM",
    );
  });

  it("is closed exactly at closing time and opens tomorrow", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-10T19:00:00"));
    expect(describeOpenStatus(status).text).toBe(
      "Closed · opens tomorrow 8:00 AM",
    );
  });

  it("skips the weekly off day: Saturday evening -> Monday", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-12T20:00:00"));
    expect(describeOpenStatus(status).text).toBe(
      "Closed · opens Monday 8:00 AM",
    );
  });

  it("is closed all day on the weekly off day", () => {
    const status = getOpenStatus(shop, [], ist("2026-12-13T10:00:00"));
    expect(status.kind).toBe("closed");
    expect(describeOpenStatus(status).text).toBe(
      "Closed today (weekly off) · opens tomorrow 8:00 AM",
    );
  });

  it("shows a declared holiday with its reason, and skips it", () => {
    const holidays = [
      { date: "2026-12-25", reason: "Christmas" },
      { date: "2026-12-26", reason: null },
    ];
    const status = getOpenStatus(shop, holidays, ist("2026-12-25T10:00:00"));
    // 26th = holiday, 27th = Sunday (weekly off) -> Monday 28th
    expect(describeOpenStatus(status)).toEqual({
      tone: "red",
      text: "Holiday today: Christmas · opens Monday 8:00 AM",
    });
  });

  it("uses India time, not UTC (03:00 UTC = 08:30 IST = open)", () => {
    expect(getOpenStatus(shop, [], new Date("2026-12-10T03:00:00Z")).kind).toBe(
      "open",
    );
  });

  it("works without a lunch break", () => {
    const noLunch = { ...shop, lunch_break_start: null, lunch_break_end: null };
    expect(getOpenStatus(noLunch, [], ist("2026-12-10T14:00:00")).kind).toBe(
      "open",
    );
  });
});

describe("stock freshness", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 3_600_000).toISOString();

  it.each([
    [1, "fresh"],
    [5.9, "fresh"],
    [6, "aging"],
    [24, "aging"],
    [25, "stale"],
  ] as const)("%s hours old -> %s", (hours, expected) => {
    expect(freshnessOf(hoursAgo(hours), now)).toBe(expected);
  });

  it("says how long ago", () => {
    expect(updatedAgo(hoursAgo(3), now)).toBe("Updated 3 hours ago");
  });

  it("treats a shop that never updated as stale", () => {
    expect(isStockStale(null, now)).toBe(true);
    expect(isStockStale(hoursAgo(2), now)).toBe(false);
  });
});
