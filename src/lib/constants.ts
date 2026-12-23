import type { Database } from "@/types/database";

/**
 * App-wide constants shared by client and server code.
 * (Per-card ration quantities are NOT here on purpose: they change by
 * government order, so they live in the `entitlements` database table.)
 */

export const APP_NAME = "RationStock";
export const APP_TAGLINE = "Know before you go.";
export const APP_TAGLINE_ML = "പോകുന്നതിനു മുമ്പ് അറിയാം.";

/** All dates and times are shown in Indian Standard Time. */
export const APP_TIME_ZONE = "Asia/Kolkata";

/** Kerala ration card types, in the same order as the `card_type` enum. */
export const CARD_TYPES = ["AAY", "PHH", "NPS", "NPNS"] as const;
/** Comes from the generated database types, so it always matches Postgres. */
export type CardType = Database["public"]["Enums"]["card_type"];

type CardTypeInfo = {
  code: CardType;
  /** Official scheme name */
  name: string;
  /** What people usually call it (BPL / APL) */
  commonName: string;
  colourEn: string;
  colourMl: string;
  /** Tailwind classes for the coloured badge (tokens defined in globals.css) */
  badgeClass: string;
};

export const CARD_TYPE_INFO: Record<CardType, CardTypeInfo> = {
  AAY: {
    code: "AAY",
    name: "Antyodaya Anna Yojana",
    commonName: "Antyodaya",
    colourEn: "Yellow card",
    colourMl: "മഞ്ഞ കാർഡ്",
    badgeClass: "bg-ration-aay text-black",
  },
  PHH: {
    code: "PHH",
    name: "Priority Household",
    commonName: "BPL",
    colourEn: "Pink card",
    colourMl: "പിങ്ക് കാർഡ്",
    badgeClass: "bg-ration-phh text-black",
  },
  NPS: {
    code: "NPS",
    name: "Non-Priority Subsidy",
    commonName: "APL",
    colourEn: "Blue card",
    colourMl: "നീല കാർഡ്",
    badgeClass: "bg-ration-nps text-white",
  },
  NPNS: {
    code: "NPNS",
    name: "Non-Priority Non-Subsidy",
    commonName: "APL",
    colourEn: "White card",
    colourMl: "വെള്ള കാർഡ്",
    badgeClass: "bg-ration-npns text-black border border-border",
  },
};

/**
 * e.g. "PHH (BPL) — Pink card" — users know cards by BPL/APL and by colour.
 * In Malayalam: "PHH (BPL) — പിങ്ക് കാർഡ്" (codes stay as printed on the card).
 */
export function cardTypeLabel(code: CardType, lang: Language = "en"): string {
  const info = CARD_TYPE_INFO[code];
  const colour = lang === "ml" ? info.colourMl : info.colourEn;
  return `${info.code} (${info.commonName}) — ${colour}`;
}

/** "Pink card" / "പിങ്ക് കാർഡ്". */
export function cardColour(code: CardType, lang: Language = "en"): string {
  const info = CARD_TYPE_INFO[code];
  return lang === "ml" ? info.colourMl : info.colourEn;
}

/** Kerala's 14 districts (used in dropdowns). */
export const KERALA_DISTRICTS = [
  "Thiruvananthapuram",
  "Kollam",
  "Pathanamthitta",
  "Alappuzha",
  "Kottayam",
  "Idukki",
  "Ernakulam",
  "Thrissur",
  "Palakkad",
  "Malappuram",
  "Kozhikode",
  "Wayanad",
  "Kannur",
  "Kasaragod",
] as const;
export type KeralaDistrict = (typeof KERALA_DISTRICTS)[number];

export const LANGUAGES = ["en", "ml"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Supabase Storage buckets (created in the storage migration). */
export const STORAGE_BUCKETS = {
  shopPhotos: "shop-photos",
  banners: "banners",
} as const;

export function isKeralaDistrict(value: unknown): value is KeralaDistrict {
  return (
    typeof value === "string" &&
    (KERALA_DISTRICTS as readonly string[]).includes(value)
  );
}

/** Units an item can be measured in (same list as the DB check). */
export const ITEM_UNITS = ["kg", "litre", "packet"] as const;
export type ItemUnit = (typeof ITEM_UNITS)[number];

export function isItemUnit(value: unknown): value is ItemUnit {
  return (
    typeof value === "string" &&
    (ITEM_UNITS as readonly string[]).includes(value)
  );
}

export type ShopStatus = Database["public"]["Enums"]["shop_status"];
export const SHOP_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const satisfies readonly ShopStatus[];

export type UserRole = Database["public"]["Enums"]["user_role"];
export const USER_ROLES = [
  "user",
  "shop_admin",
  "super_admin",
] as const satisfies readonly UserRole[];

export const ROLE_LABELS: Record<UserRole, string> = {
  user: "Card holder",
  shop_admin: "Shop owner",
  super_admin: "Super Admin",
};
