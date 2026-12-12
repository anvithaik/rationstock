import { z } from "zod";

/**
 * Banners: images a shop shows at the top of its customers' Home page.
 * Max 5 ACTIVE per shop (decision) — enforced by the DB trigger
 * banners_limit_active; the form only shows the friendly message.
 *
 * The owner picks whole DAYS (India time). The database stores moments
 * (timestamptz), so:
 *   start day "2026-12-12" → starts_at = 12 Dec 00:00 IST
 *   end day   "2026-12-20" → ends_at   = 21 Dec 00:00 IST (shows all of the 20th)
 */

export const MAX_ACTIVE_BANNERS = 5;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const IST_OFFSET = "+05:30";

const optionalText = z
  .string()
  .trim()
  .max(120, { error: "Keep it under 120 characters" });

export const bannerDetailsSchema = z
  .object({
    title: optionalText,
    linkText: optionalText,
    isActive: z.boolean(),
    startDate: z.string().regex(DATE_REGEX, { error: "Choose a start date" }),
    endDate: z.union([
      z.literal(""),
      z.string().regex(DATE_REGEX, { error: "Choose a valid date" }),
    ]),
  })
  .refine((v) => v.endDate === "" || v.endDate >= v.startDate, {
    error: "The end date can't be before the start date",
    path: ["endDate"],
  });
export type BannerDetailsInput = z.input<typeof bannerDetailsSchema>;

/** "2026-12-12" → ISO moment of 00:00 that day in India. */
export function istDayStart(date: string): string {
  return new Date(`${date}T00:00:00${IST_OFFSET}`).toISOString();
}

/** Form day range → the database's starts_at / ends_at. */
export function bannerWindow(startDate: string, endDate: string) {
  let endsAt: string | null = null;
  if (endDate) {
    const end = new Date(`${endDate}T00:00:00${IST_OFFSET}`);
    end.setUTCDate(end.getUTCDate() + 1); // shows the WHOLE end day
    endsAt = end.toISOString();
  }
  return { starts_at: istDayStart(startDate), ends_at: endsAt };
}

/** The other way: database moments → the days shown in the form. */
export function bannerDays(
  startsAt: string,
  endsAt: string | null,
): { startDate: string; endDate: string } {
  const istDay = (ms: number) =>
    new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return {
    startDate: istDay(new Date(startsAt).getTime()),
    // ends_at is the NEXT midnight, so step back 1 ms to get the last day.
    endDate: endsAt ? istDay(new Date(endsAt).getTime() - 1) : "",
  };
}

export type BannerState = "showing" | "scheduled" | "ended" | "off";

/** What customers see right now (same rule as the RLS policy). */
export function bannerState(
  banner: { is_active: boolean; starts_at: string; ends_at: string | null },
  now: Date,
): BannerState {
  if (!banner.is_active) return "off";
  if (banner.ends_at && new Date(banner.ends_at) <= now) return "ended";
  if (new Date(banner.starts_at) > now) return "scheduled";
  return "showing";
}
