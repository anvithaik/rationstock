import { createT, type T } from "@/lib/i18n/translate";
import { weekdayOf } from "@/lib/validations/stock";

/**
 * Rules for the Holidays page, shared by the form (instant error) and the
 * server action (the real check). Pure, tested in tests/special-days.test.ts.
 *
 *  - A HOLIDAY can't be on a weekly off day (the shop is closed anyway).
 *  - A SPECIAL WORKING DAY must be on a weekly off day (e.g. a Sunday the
 *    government made a working day) — other days are working days already.
 */

const EN = createT("en");
const dayName = (date: string, t: T) => t.maybe(`days.${weekdayOf(date)}`);

/** Error message for a holiday date, or null if it's fine. */
export function holidayDateProblem(
  date: string,
  today: string,
  weeklyOff: readonly number[],
  t: T = EN,
): string | null {
  if (!date) return null;
  if (date < today) return t("owner.holidayForm.futureDate");
  if (weeklyOff.includes(weekdayOf(date))) {
    return t("owner.holidayForm.alreadyOff", { day: dayName(date, t) });
  }
  return null;
}

/** Error message for a special working day date, or null if it's fine. */
export function workingDayDateProblem(
  date: string,
  today: string,
  weeklyOff: readonly number[],
  t: T = EN,
): string | null {
  if (!date) return null;
  if (date < today) return t("owner.holidayForm.futureDate");
  if (!weeklyOff.includes(weekdayOf(date))) {
    return t("owner.holidayForm.alreadyWorking", { day: dayName(date, t) });
  }
  return null;
}
