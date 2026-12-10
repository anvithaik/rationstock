import { z } from "zod";

import { isKeralaDistrict } from "@/lib/constants";
import type { Database } from "@/types/database";

import {
  districtSchema,
  emptyToNull,
  MOBILE_REGEX,
  TIME_REGEX,
} from "./common";

/**
 * Shop registration form (/register-shop).
 * Mirrors the CHECK constraints on the `shops` table, so the owner sees a
 * clear message in the form instead of a database error.
 */

type ShopRow = Database["public"]["Tables"]["shops"]["Row"];
type ShopInsert = Database["public"]["Tables"]["shops"]["Insert"];

/** Days for the "weekly off" checkboxes. 0 = Sunday, like JavaScript getDay(). */
export const WEEK_DAYS = [
  { value: 0, label: "Sun", name: "Sunday" },
  { value: 1, label: "Mon", name: "Monday" },
  { value: 2, label: "Tue", name: "Tuesday" },
  { value: 3, label: "Wed", name: "Wednesday" },
  { value: 4, label: "Thu", name: "Thursday" },
  { value: 5, label: "Fri", name: "Friday" },
  { value: 6, label: "Sat", name: "Saturday" },
] as const;

const optionalTime = z.string().refine((v) => v === "" || TIME_REGEX.test(v), {
  error: "Enter a valid time",
});

/** Fields shared by registration and the dashboard Profile page. */
const shopBaseObject = z.object({
  shopName: z.string().trim().min(2, { error: "Enter the shop name" }).max(120),
  ownerName: z
    .string()
    .trim()
    .min(2, { error: "Enter the owner's name" })
    .max(120),
  mobile: z.string().trim().regex(MOBILE_REGEX, {
    error: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9",
  }),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[0-9][0-9 -]{5,14}$/.test(v), {
      error: "Enter a valid phone number",
    }),
  address: z.string().trim().max(300),
  place: z
    .string()
    .trim()
    .min(2, { error: "Enter the place (town or village)" })
    .max(100),
  taluk: z.string().trim().max(100),
  district: districtSchema,
  pincode: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[1-9][0-9]{5}$/.test(v), {
      error: "Enter a 6-digit pincode",
    }),
  lat: z.number({ error: "Set the shop location" }).min(-90).max(90),
  lng: z.number({ error: "Set the shop location" }).min(-180).max(180),
  openingTime: z.string().regex(TIME_REGEX, {
    error: "Enter the opening time",
  }),
  closingTime: z.string().regex(TIME_REGEX, {
    error: "Enter the closing time",
  }),
  lunchStart: optionalTime,
  lunchEnd: optionalTime,
  weeklyOff: z.array(z.number().int().min(0).max(6)).max(7),
});

/** Timing rules (both forms): closing after opening, lunch inside hours. */
function checkTimings(
  v: z.output<typeof shopBaseObject>,
  ctx: z.RefinementCtx,
): void {
  // "HH:MM" strings compare correctly as text ("08:00" < "13:30").
  if (v.closingTime <= v.openingTime) {
    ctx.addIssue({
      code: "custom",
      path: ["closingTime"],
      message: "Closing time must be after opening time",
    });
  }

  const hasStart = v.lunchStart !== "";
  const hasEnd = v.lunchEnd !== "";
  if (hasStart !== hasEnd) {
    ctx.addIssue({
      code: "custom",
      path: [hasStart ? "lunchEnd" : "lunchStart"],
      message: "Enter both lunch break times, or leave both empty",
    });
  } else if (hasStart && hasEnd) {
    if (v.lunchEnd <= v.lunchStart) {
      ctx.addIssue({
        code: "custom",
        path: ["lunchEnd"],
        message: "Lunch break must end after it starts",
      });
    } else if (v.lunchStart < v.openingTime || v.lunchEnd > v.closingTime) {
      ctx.addIssue({
        code: "custom",
        path: ["lunchStart"],
        message: "Lunch break must be within opening hours",
      });
    }
  }
}

/** Registration (/register-shop): adds the ARD number and the declaration. */
export const shopFormSchema = shopBaseObject
  .extend({
    ardNumber: z
      .string()
      .trim()
      .min(1, { error: "Enter the ARD number" })
      .max(30, { error: "ARD number is too long" })
      .regex(/^[A-Za-z0-9][A-Za-z0-9 /-]*$/, {
        error: "Use only letters, numbers, spaces, / or -",
      }),
    declaration: z.boolean().refine((v) => v, {
      error: "Please confirm that you are the licensed owner/operator",
    }),
  })
  .superRefine(checkTimings);

/**
 * Dashboard Profile (Phase 5): everything except the ARD number, which is
 * read-only after approval (also enforced by the shops_guard trigger).
 * Extra keys (ardNumber, declaration) are ignored when parsing.
 */
export const shopProfileSchema = shopBaseObject.superRefine(checkTimings);
export type ShopProfileValues = z.output<typeof shopProfileSchema>;

export type ShopFormInput = z.input<typeof shopFormSchema>;
export type ShopFormValues = z.output<typeof shopFormSchema>;

/** The shop columns an owner may fill in (no id, owner, status or photo). */
export type ShopDetails = Omit<
  ShopInsert,
  | "id"
  | "owner_id"
  | "status"
  | "rejection_reason"
  | "approved_by"
  | "approved_at"
  | "photo_url"
  | "created_at"
  | "updated_at"
>;

/** Profile values -> database columns (no ARD number). */
export function toShopProfileUpdate(
  v: ShopProfileValues,
): Omit<ShopDetails, "ard_number"> {
  return {
    shop_name: v.shopName,
    owner_name: v.ownerName,
    mobile: v.mobile,
    phone: emptyToNull(v.phone),
    address: emptyToNull(v.address),
    place: v.place,
    taluk: emptyToNull(v.taluk),
    district: v.district,
    pincode: emptyToNull(v.pincode),
    lat: v.lat,
    lng: v.lng,
    opening_time: v.openingTime,
    closing_time: v.closingTime,
    lunch_break_start: emptyToNull(v.lunchStart),
    lunch_break_end: emptyToNull(v.lunchEnd),
    weekly_off: [...new Set(v.weeklyOff)].sort((a, b) => a - b),
  };
}

/** Registration values -> database columns. */
export function toShopDetails(v: ShopFormValues): ShopDetails {
  return { ...toShopProfileUpdate(v), ard_number: v.ardNumber.toUpperCase() };
}

/** Postgres returns times as "HH:MM:SS"; the time input wants "HH:MM". */
function toHHMM(time: string | null): string {
  return time ? time.slice(0, 5) : "";
}

/** Starting values for the form (district may be unset). */
export type ShopFormDefaults = Omit<ShopFormInput, "district"> & {
  district?: ShopFormInput["district"];
};

/** A saved shop -> form values (for "Edit and resubmit"). */
export function shopToFormInput(shop: ShopRow): ShopFormDefaults {
  return {
    shopName: shop.shop_name,
    ownerName: shop.owner_name,
    ardNumber: shop.ard_number,
    mobile: shop.mobile,
    phone: shop.phone ?? "",
    address: shop.address ?? "",
    place: shop.place,
    taluk: shop.taluk ?? "",
    district: isKeralaDistrict(shop.district) ? shop.district : undefined,
    pincode: shop.pincode ?? "",
    lat: shop.lat,
    lng: shop.lng,
    openingTime: toHHMM(shop.opening_time),
    closingTime: toHHMM(shop.closing_time),
    lunchStart: toHHMM(shop.lunch_break_start),
    lunchEnd: toHHMM(shop.lunch_break_end),
    weeklyOff: shop.weekly_off,
    declaration: false,
  };
}

/** Friendly text for the database errors a registration can hit. */
export function shopSaveErrorMessage(error: {
  code?: string;
  message?: string;
}): { field?: "ardNumber"; message: string } {
  if (error.code === "23505") {
    // unique_violation: which unique constraint?
    if (error.message?.includes("ard_number")) {
      return {
        field: "ardNumber",
        message: "This ARD number is already registered.",
      };
    }
    if (error.message?.includes("owner_id")) {
      return { message: "You have already registered a shop." };
    }
  }
  if (error.code === "42501") {
    return { message: "You are not allowed to make this change." };
  }
  return { message: "Could not save the shop. Please try again." };
}
