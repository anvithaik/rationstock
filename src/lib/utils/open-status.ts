import { formatInTimeZone } from "date-fns-tz";

import { APP_TIME_ZONE } from "@/lib/constants";
import { formatTime12h } from "@/lib/utils/time";

/**
 * "Is the shop open right now?" — in India time, like the SQL function
 * shop_is_open_now(). A PURE function: the current time is passed in, so the
 * tests can check any moment (tests/open-status.test.ts).
 * Used by the shop dashboard (Phase 5) and the customer home page (Phase 6).
 */

export type ShopTimings = {
  opening_time: string; // "08:00:00"
  closing_time: string;
  lunch_break_start: string | null;
  lunch_break_end: string | null;
  weekly_off: number[]; // 0 = Sunday ... 6 = Saturday
};

export type Holiday = { date: string; reason: string | null }; // "2026-12-25"

export type NextOpening = {
  /** 0 = later today, 1 = tomorrow, ... */
  daysFromToday: number;
  date: string;
  time: string;
};

export type OpenStatus =
  | { kind: "open"; closesAt: string; lunchStartsAt: string | null }
  | { kind: "lunch"; reopensAt: string }
  | {
      kind: "closed";
      why: "before-opening" | "after-closing" | "weekly-off";
      nextOpening: NextOpening | null;
    }
  | { kind: "holiday"; reason: string | null; nextOpening: NextOpening | null };

/** "08:00" -> "08:00:00" so times compare correctly as text. */
function toHMS(time: string): string {
  return time.length === 5 ? `${time}:00` : time.slice(0, 8);
}

/** "2026-12-10" + n days -> "2026-12-1x" and its weekday (0 = Sunday). */
function addDays(date: string, days: number): { date: string; dow: number } {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return { date: utc.toISOString().slice(0, 10), dow: utc.getUTCDay() };
}

export function getOpenStatus(
  shop: ShopTimings,
  holidays: readonly Holiday[],
  now: Date,
): OpenStatus {
  const today = formatInTimeZone(now, APP_TIME_ZONE, "yyyy-MM-dd");
  const time = formatInTimeZone(now, APP_TIME_ZONE, "HH:mm:ss");
  const dow = addDays(today, 0).dow;

  const opening = toHMS(shop.opening_time);
  const closing = toHMS(shop.closing_time);
  const lunchStart = shop.lunch_break_start
    ? toHMS(shop.lunch_break_start)
    : null;
  const lunchEnd = shop.lunch_break_end ? toHMS(shop.lunch_break_end) : null;

  const holidayOn = (date: string) => holidays.find((h) => h.date === date);
  const isWorkingDay = (date: string, weekday: number) =>
    !shop.weekly_off.includes(weekday) && !holidayOn(date);

  /** The next working day after today (within two weeks). */
  const nextWorkingDay = (): NextOpening | null => {
    for (let i = 1; i <= 14; i++) {
      const day = addDays(today, i);
      if (isWorkingDay(day.date, day.dow)) {
        return { daysFromToday: i, date: day.date, time: opening };
      }
    }
    return null;
  };

  const holiday = holidayOn(today);
  if (holiday) {
    return {
      kind: "holiday",
      reason: holiday.reason,
      nextOpening: nextWorkingDay(),
    };
  }
  if (shop.weekly_off.includes(dow)) {
    return { kind: "closed", why: "weekly-off", nextOpening: nextWorkingDay() };
  }
  if (time < opening) {
    return {
      kind: "closed",
      why: "before-opening",
      nextOpening: { daysFromToday: 0, date: today, time: opening },
    };
  }
  if (time >= closing) {
    return {
      kind: "closed",
      why: "after-closing",
      nextOpening: nextWorkingDay(),
    };
  }
  if (lunchStart && lunchEnd && time >= lunchStart && time < lunchEnd) {
    return { kind: "lunch", reopensAt: lunchEnd };
  }
  return {
    kind: "open",
    closesAt: closing,
    lunchStartsAt: lunchStart && time < lunchStart ? lunchStart : null,
  };
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function describeNext(next: NextOpening | null): string {
  if (!next) return "";
  const day =
    next.daysFromToday === 0
      ? "today"
      : next.daysFromToday === 1
        ? "tomorrow"
        : (WEEKDAY_NAMES[addDays(next.date, 0).dow] ?? next.date);
  return ` · opens ${day} ${formatTime12h(next.time)}`;
}

export type OpenStatusTone = "green" | "amber" | "red";

/** Text + colour for the big badge, e.g. "Open now · closes 7:00 PM". */
export function describeOpenStatus(status: OpenStatus): {
  tone: OpenStatusTone;
  text: string;
} {
  switch (status.kind) {
    case "open":
      return {
        tone: "green",
        text: `Open now · closes ${formatTime12h(status.closesAt)}`,
      };
    case "lunch":
      return {
        tone: "amber",
        text: `Lunch break · reopens ${formatTime12h(status.reopensAt)}`,
      };
    case "closed":
      return {
        tone: "red",
        text: `Closed${status.why === "weekly-off" ? " today (weekly off)" : ""}${describeNext(status.nextOpening)}`,
      };
    case "holiday":
      return {
        tone: "red",
        text: `Holiday today${status.reason ? `: ${status.reason}` : ""}${describeNext(status.nextOpening)}`,
      };
  }
}

/** "8:00 AM – 7:00 PM · Lunch 1:00 PM – 2:00 PM · Weekly off: Sunday" */
export function timingsText(shop: ShopTimings): string {
  const parts = [
    `${formatTime12h(shop.opening_time)} – ${formatTime12h(shop.closing_time)}`,
  ];
  if (shop.lunch_break_start && shop.lunch_break_end) {
    parts.push(
      `Lunch ${formatTime12h(shop.lunch_break_start)} – ${formatTime12h(shop.lunch_break_end)}`,
    );
  }
  const offDays = [...shop.weekly_off]
    .sort((a, b) => a - b)
    .map((day) => WEEKDAY_NAMES[day])
    .filter(Boolean);
  if (offDays.length > 0) parts.push(`Weekly off: ${offDays.join(", ")}`);
  return parts.join(" · ");
}
