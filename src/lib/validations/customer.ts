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
