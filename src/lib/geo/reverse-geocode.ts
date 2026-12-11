import "server-only";

import { cacheLife } from "next/cache";

import { parseNominatim, type FoundAddress } from "@/lib/geo/nominatim";

/**
 * Coordinates -> place / pincode / district, via OpenStreetMap Nominatim.
 *
 * Nominatim's free-use rules (operations.osmfoundation.org/policies/nominatim):
 *   - at most 1 request per second  -> we wait between calls;
 *   - a User-Agent that names the app -> set below (no personal details);
 *   - cache the results -> "use cache" below: the same spot is looked up
 *     only once, then served from Next.js' cache for days.
 */

let lastCall = 0;

async function waitForTurn() {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCall = Date.now();
}

/**
 * Cached by its arguments (the coordinates, rounded by the caller).
 * A failure THROWS, so it is never cached; the next try asks again.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<FoundAddress> {
  "use cache";
  cacheLife("weeks"); // place names and pincodes rarely change

  await waitForTurn();
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
    zoom: "16", // village / suburb level
    addressdetails: "1",
    "accept-language": "en", // English names, to match our district list
  }).toString();

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const response = await fetch(url, {
    headers: {
      "User-Agent": `RationStock/1.0 (ration shop stock app${site ? `; ${site}` : ""})`,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Nominatim answered ${response.status}`);
  }
  return parseNominatim(await response.json());
}
