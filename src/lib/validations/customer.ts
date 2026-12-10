import { z } from "zod";

import { CARD_TYPES, LANGUAGES } from "@/lib/constants";
import type { Database } from "@/types/database";

import { districtSchema, emptyToNull, optionalMobileSchema } from "./common";

/** Customer onboarding form (/onboarding/customer). */
export const customerOnboardingSchema = z
  .object({
    cardType: z.enum(CARD_TYPES, { error: "Choose your ration card type" }),
    district: districtSchema,
    place: z
      .string()
      .trim()
      .min(2, { error: "Enter your place (town or village)" })
      .max(100),
    phone: optionalMobileSchema,
    // Location is optional for customers: null = not shared.
    lat: z.number().min(-90).max(90).nullable(),
    lng: z.number().min(-180).max(180).nullable(),
    preferredLanguage: z.enum(LANGUAGES),
  })
  .refine((v) => (v.lat === null) === (v.lng === null), {
    error: "Location is incomplete. Please try again.",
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
    .min(3, { error: "Tell us what is wrong (at least 3 letters)" })
    .max(500, { error: "Keep it under 500 characters" }),
});
export type StockReportInput = z.input<typeof stockReportSchema>;

/** "Rate this shop": 1–5 stars + optional comment. One per user (editable). */
export const reviewSchema = z.object({
  rating: z
    .number({ error: "Choose 1 to 5 stars" })
    .int()
    .min(1, { error: "Choose 1 to 5 stars" })
    .max(5),
  comment: z
    .string()
    .trim()
    .max(1000, { error: "Keep it under 1000 characters" }),
});
export type ReviewInput = z.input<typeof reviewSchema>;

/** Name on the Profile page. */
export const fullNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Enter your name" })
  .max(80, { error: "Keep it under 80 characters" });
