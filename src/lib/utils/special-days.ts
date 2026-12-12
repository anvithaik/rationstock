import { WEEK_DAYS } from "@/lib/validations/shop";
import { weekdayOf } from "@/lib/validations/stock";

/**
 * Rules for the Holidays page, shared by the form (instant error) and the
 * server action (the real check). Pure, tested in tests/special-days.test.ts.
 *
 *  - A HOLIDAY can't be on a weekly off day (the shop is closed anyway).
 *  - A SPECIAL WORKING DAY must be on a weekly off day (e.g. a Sunday the
 *    government made a working day) — other days are working days already.
 */

const dayName = (date: string) => WEEK_DAYS[weekdayOf(date)]?.name ?? "This";

/** Error message for a holiday date, or null if it's fine. */
export function holidayDateProblem(
  date: string,
  today: string,
  weeklyOff: readonly number[],
): string | null {
  if (!date) return null;
  if (date < today) return "Choose today or a future date.";
  if (weeklyOff.includes(weekdayOf(date))) {
    return `${dayName(date)} is already your weekly off. No need to add it.`;
  }
  return null;
}

/** Error message for a special working day date, or null if it's fine. */
export function workingDayDateProblem(
  date: string,
  today: string,
  weeklyOff: readonly number[],
): string | null {
  if (!date) return null;
  if (date < today) return "Choose today or a future date.";
  if (!weeklyOff.includes(weekdayOf(date))) {
    return `${dayName(date)} is already a working day. Choose one of your weekly off days.`;
  }
  return null;
}
