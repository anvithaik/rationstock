import { describe, expect, it } from "vitest";

import { workingDayText } from "@/lib/push/messages";
import { describeOpenStatus, getOpenStatus } from "@/lib/utils/open-status";
import {
  holidayDateProblem,
  workingDayDateProblem,
} from "@/lib/utils/special-days";
import { weekdayOf, workingDaySchema } from "@/lib/validations/stock";

// 2026-12-13 is a Sunday; the shop's weekly off is Sunday (0).
const SUNDAY = "2026-12-13";
const MONDAY = "2026-12-14";
const TODAY = "2026-12-11"; // Friday
const shop = {
  opening_time: "08:00:00",
  closing_time: "19:00:00",
  lunch_break_start: "13:00:00",
  lunch_break_end: "14:00:00",
  weekly_off: [0],
};
/** India time → Date. */
const ist = (date: string, time: string) => new Date(`${date}T${time}+05:30`);

describe("weekdayOf", () => {
  it("knows the day of the week", () => {
    expect(weekdayOf(SUNDAY)).toBe(0);
    expect(weekdayOf(MONDAY)).toBe(1);
  });
});

describe("holiday on a weekly off day is refused", () => {
  it("Sunday → error, Monday → fine", () => {
    expect(holidayDateProblem(SUNDAY, TODAY, [0])).toBe(
      "Sunday is already your weekly off. No need to add it.",
    );
    expect(holidayDateProblem(MONDAY, TODAY, [0])).toBeNull();
  });
  it("past dates are refused; empty date shows nothing yet", () => {
    expect(holidayDateProblem("2026-12-01", TODAY, [0])).toBe(
      "Choose today or a future date.",
    );
    expect(holidayDateProblem("", TODAY, [0])).toBeNull();
  });
});

describe("special working day must be a weekly off day", () => {
  it("Sunday → fine, Monday → error", () => {
    expect(workingDayDateProblem(SUNDAY, TODAY, [0])).toBeNull();
    expect(workingDayDateProblem(MONDAY, TODAY, [0])).toBe(
      "Monday is already a working day. Choose one of your weekly off days.",
    );
  });
  it("closing must be after opening", () => {
    const base = { date: SUNDAY, reason: "" };
    expect(
      workingDaySchema.safeParse({
        ...base,
        openingTime: "09:00",
        closingTime: "13:00",
      }).success,
    ).toBe(true);
    expect(
      workingDaySchema.safeParse({
        ...base,
        openingTime: "13:00",
        closingTime: "09:00",
      }).success,
    ).toBe(false);
  });
});

describe("getOpenStatus with a special working Sunday", () => {
  const working = [
    {
      date: SUNDAY,
      reason: "Govt order",
      kind: "working",
      opening_time: "09:00:00",
      closing_time: "13:00:00",
    },
  ];

  it("normally closed on Sunday (weekly off)", () => {
    expect(getOpenStatus(shop, [], ist(SUNDAY, "10:00:00")).kind).toBe(
      "closed",
    );
  });

  it("open on that Sunday with ITS own times", () => {
    const status = getOpenStatus(shop, working, ist(SUNDAY, "10:00:00"));
    expect(status).toMatchObject({
      kind: "open",
      closesAt: "13:00:00",
      specialDay: true,
    });
    expect(describeOpenStatus(status).text).toBe(
      "Open now (special working day) · closes 1:00 PM",
    );
  });

  it("before 9 AM: opens later today at 9; after 1 PM: closed", () => {
    expect(getOpenStatus(shop, working, ist(SUNDAY, "08:30:00"))).toMatchObject(
      {
        kind: "closed",
        why: "before-opening",
        nextOpening: { daysFromToday: 0, time: "09:00:00" },
      },
    );
    expect(getOpenStatus(shop, working, ist(SUNDAY, "13:00:00"))).toMatchObject(
      { kind: "closed", why: "after-closing" },
    );
  });

  it("Saturday evening: next opening is the special Sunday at 9 AM", () => {
    expect(
      getOpenStatus(shop, working, ist("2026-12-12", "20:00:00")),
    ).toMatchObject({
      kind: "closed",
      nextOpening: { daysFromToday: 1, date: SUNDAY, time: "09:00:00" },
    });
  });

  it("a plain holiday row still means closed", () => {
    expect(
      getOpenStatus(
        shop,
        [{ date: MONDAY, reason: "Onam", kind: "holiday" }],
        ist(MONDAY, "10:00:00"),
      ).kind,
    ).toBe("holiday");
  });
});

describe("working day notification text", () => {
  it("has the date and timings in both languages", () => {
    const text = workingDayText(
      "ARD 12",
      SUNDAY,
      "09:00",
      "13:00",
      "Govt order",
    );
    expect(text.en.title).toBe("ARD 12 open on 13 Dec (Sun)");
    expect(text.en.body).toBe(
      "Special working day (Govt order). Timings: 9:00 AM – 1:00 PM.",
    );
    expect(text.ml.title).toBe("ARD 12 ഡിസംബർ 13 (ഞായർ) തുറക്കും");
  });
});
