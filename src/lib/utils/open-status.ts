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

/**
 * A special day from shop_holidays ("2026-12-25").
 *  kind "holiday" (default) → closed all day;
 *  kind "working"           → OPEN that day with its own times, even on a
 *                             weekly off day (government-declared working
 *                             Sunday). The normal lunch break still applies.
 */
export type Holiday = {
  date: string;
  reason: string | null;
  kind?: string; // "holiday" | "working" (the DB column is text)
  opening_time?: string | null;
  closing_time?: string | null;
};

export type NextOpening = {
  /** 0 = later today, 1 = tomorrow, ... */
  daysFromToday: number;
  date: string;
  time: string;
};

export type OpenStatus =
  | {
      kind: "open";
      closesAt: string;
      lunchStartsAt: string | null;
      /** Today is a special working day (normally a weekly off). */
      specialDay?: boolean;
    }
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

  const specialOn = (date: string) => holidays.find((h) => h.date === date);

  /** Opening + closing for a date, or null when the shop is closed all day. */
  const hoursOn = (
    date: string,
    weekday: number,
  ): { open: string; close: string } | null => {
    const special = specialOn(date);
    if (special) {
      if (
        special.kind === "working" &&
        special.opening_time &&
        special.closing_time
      ) {
        return {
          open: toHMS(special.opening_time),
          close: toHMS(special.closing_time),
        };
      }
      return null; // holiday
    }
    if (shop.weekly_off.includes(weekday)) return null;
    return { open: opening, close: closing };
  };

  /** The next working day after today (within two weeks). */
  const nextWorkingDay = (): NextOpening | null => {
    for (let i = 1; i <= 14; i++) {
      const day = addDays(today, i);
      const hours = hoursOn(day.date, day.dow);
      if (hours) {
        return { daysFromToday: i, date: day.date, time: hours.open };
      }
    }
    return null;
  };

  const special = specialOn(today);
  const hours = hoursOn(today, dow);
  if (!hours) {
    if (special) {
      return {
        kind: "holiday",
        reason: special.reason,
        nextOpening: nextWorkingDay(),
      };
    }
    return { kind: "closed", why: "weekly-off", nextOpening: nextWorkingDay() };
  }
  if (time < hours.open) {
    return {
      kind: "closed",
      why: "before-opening",
      nextOpening: { daysFromToday: 0, date: today, time: hours.open },
    };
  }
  if (time >= hours.close) {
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
    closesAt: hours.close,
    lunchStartsAt: lunchStart && time < lunchStart ? lunchStart : null,
    ...(special && { specialDay: true }),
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
        text: `Open now${status.specialDay ? " (special working day)" : ""} · closes ${formatTime12h(status.closesAt)}`,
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
