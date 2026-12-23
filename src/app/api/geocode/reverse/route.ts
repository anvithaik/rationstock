import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { reverseGeocode } from "@/lib/geo/reverse-geocode";

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

/**
 * GET /api/geocode/reverse?lat=..&lng=.. -> { place, pincode, district }
 * For the shop form: fills the empty place / pincode / district fields after
 * the owner picks the location. Logged-in users only. The browser talks only
 * to OUR server; our server talks to OpenStreetMap (decision).
 */
export async function GET(request: NextRequest) {
  const t = await getT();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { message: t("owner.api.pleaseLogin") },
      { status: 401 },
    );
  }

  const parsed = querySchema.safeParse({
    lat: request.nextUrl.searchParams.get("lat"),
    lng: request.nextUrl.searchParams.get("lng"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { message: t("owner.shopForm.invalidLocation") },
      { status: 400 },
    );
  }

  // 4 decimals = about 11 m: close taps share one cached answer.
  const round = (n: number) => Math.round(n * 10_000) / 10_000;
  try {
    const found = await reverseGeocode(
      round(parsed.data.lat),
      round(parsed.data.lng),
    );
    return NextResponse.json(found);
  } catch (error) {
    console.error(
      "Reverse geocoding failed",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { message: t("owner.shopForm.geoFailedType") },
      { status: 502 },
    );
  }
}
