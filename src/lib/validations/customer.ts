import { z } from "zod";

import { CARD_TYPES, LANGUAGES } from "@/lib/constants";
import type { Database } from "@/types/database";

import { districtSchema, emptyToNull, optionalMobileSchema } from "./common";

/**
 * Error messages here are i18n keys ("validation.place"): FieldError and
 * the server actions translate them with t.maybe() (Phase 11).
 */

/** Customer onboarding form (/onboarding/customer). */
export const customerOnboardingSchema = z
  .object({
    cardType: z.enum(CARD_TYPES, { error: "validation.chooseCard" }),
    district: districtSchema,
    place: z.string().trim().min(2, { error: "validation.place" }).max(100),
    phone: optionalMobileSchema,
    // Location is optional for customers: null = not shared.
    lat: z.number().min(-90).max(90).nullable(),
    lng: z.number().min(-180).max(180).nullable(),
    preferredLanguage: z.enum(LANGUAGES),
  })
  .refine((v) => (v.lat === null) === (v.lng === null), {
    error: "validation.locationIncomplete",
    path: ["lat"],
  });

export type CustomerOnboardingInput = z.input<typeof customerOnboardingSchema>;
export type CustomerOnboardingValues = z.output<
  typeof customerOnboardingSchema
>;

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

/** Form values -> the profile columns to save. */
export function toProfileUpdate(v: CustomerOnboardingValues): ProfileUpdate {
  return {
    card_type: v.cardType,
    district: v.district,
    place: v.place,
    phone: emptyToNull(v.phone),
    lat: v.lat,
    lng: v.lng,
    preferred_language: v.preferredLanguage,
  };
}

// ------------------------------------------------------------ customer app

/** "Report wrong info" on one stock row (Phase 6). */
export const stockReportSchema = z.object({
  stockId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(3, { error: "validation.reasonMin" })
    .max(500, { error: "validation.max500" }),
});
export type StockReportInput = z.input<typeof stockReportSchema>;

/** "Rate this shop": 1–5 stars + optional comment. One per user (editable). */
export const reviewSchema = z.object({
  rating: z
    .number({ error: "validation.stars" })
    .int()
    .min(1, { error: "validation.stars" })
    .max(5),
  comment: z.string().trim().max(1000, { error: "validation.max1000" }),
});
export type ReviewInput = z.input<typeof reviewSchema>;

/** Name on the Profile page. */
export const fullNameSchema = z
  .string()
  .trim()
  .min(2, { error: "validation.name" })
  .max(80, { error: "validation.max80" });
