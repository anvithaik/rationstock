import { KERALA_DISTRICTS, type KeralaDistrict } from "@/lib/constants";

/**
 * Reverse geocoding = coordinates -> place name. We use OpenStreetMap's
 * free Nominatim service (the same map data the location map shows).
 * This file is PURE (no network): it turns Nominatim's answer into the 3
 * form fields we fill, so it is unit tested (tests/nominatim.test.ts).
 */

export type FoundAddress = {
  place: string | null;
  pincode: string | null;
  district: KeralaDistrict | null;
};

/** Old / English names that OSM sometimes uses. */
const DISTRICT_ALIASES: Record<string, KeralaDistrict> = {
  trivandrum: "Thiruvananthapuram",
  quilon: "Kollam",
  alleppey: "Alappuzha",
  cochin: "Ernakulam",
  kochi: "Ernakulam",
  trichur: "Thrissur",
  palghat: "Palakkad",
  calicut: "Kozhikode",
  cannanore: "Kannur",
  kasargod: "Kasaragod",
  kasaragode: "Kasaragod",
};

/** "Kollam district" / "kollam" / "Quilon" -> "Kollam"; anything else -> null. */
export function matchKeralaDistrict(
  name: string | undefined,
): KeralaDistrict | null {
  if (!name) return null;
  const clean = name
    .toLowerCase()
    .replace(/\bdistrict\b/g, "")
    .trim();
  const exact = KERALA_DISTRICTS.find((d) => d.toLowerCase() === clean);
  return exact ?? DISTRICT_ALIASES[clean] ?? null;
}

/** The parts of Nominatim's `address` object we read. */
type NominatimAddress = Partial<
  Record<
    | "village"
    | "town"
    | "city"
    | "suburb"
    | "hamlet"
    | "municipality"
    | "state_district"
    | "county"
    | "state"
    | "postcode",
    string
  >
>;

/** Nominatim's JSON answer -> the 3 fields (null when not found). */
export function parseNominatim(json: unknown): FoundAddress {
  const address: NominatimAddress =
    typeof json === "object" &&
    json !== null &&
    "address" in json &&
    typeof json.address === "object" &&
    json.address !== null
      ? (json.address as NominatimAddress)
      : {};

  // The most specific name a customer would know: village before town, etc.
  const place =
    address.village ??
    address.town ??
    address.suburb ??
    address.city ??
    address.hamlet ??
    address.municipality ??
    null;

  // Indian pincodes are 6 digits; OSM sometimes writes "690 518".
  const postcode = (address.postcode ?? "").replace(/\s/g, "");
  const pincode = /^[1-9]\d{5}$/.test(postcode) ? postcode : null;

  // Only Kerala districts fit our dropdown.
  const inKerala = (address.state ?? "").toLowerCase() === "kerala";
  const district = inKerala
    ? (matchKeralaDistrict(address.state_district) ??
      matchKeralaDistrict(address.county))
    : null;

  return { place: place?.trim() || null, pincode, district };
}

export type AutofillField = "place" | "pincode" | "district";
export type AutofillValues = Partial<Record<AutofillField, string>>;

/**
 * Decision: fill only EMPTY fields. A field the owner already typed is
 * never changed; if the found value differs, it is only SUGGESTED
 * ("Found: ... [Use these]").
 */
export function planAutofill(
  current: Record<AutofillField, string>,
  found: FoundAddress,
): { fill: AutofillValues; suggest: AutofillValues } {
  const fill: AutofillValues = {};
  const suggest: AutofillValues = {};
  for (const field of ["place", "pincode", "district"] as const) {
    const value = found[field];
    if (!value) continue;
    const now = current[field].trim();
    if (now === "") fill[field] = value;
    else if (now.toLowerCase() !== value.toLowerCase()) suggest[field] = value;
  }
  return { fill, suggest };
}
