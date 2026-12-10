/**
 * Time helpers. Shop timings are stored as Postgres `time` ("08:00:00") and
 * shown to people in 12-hour format ("8:00 AM"), as the UI guidelines ask.
 * (The "is the shop open now?" logic comes in Phase 6.)
 */

/** "08:00" or "08:00:00" -> "8:00 AM"; "13:30:00" -> "1:30 PM". */
export function formatTime12h(time: string): string {
  const [hourText = "", minuteText = ""] = time.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return time;
  }
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}
