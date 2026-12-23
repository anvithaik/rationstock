import "server-only";

import { addDays, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

import {
  getCurrentUser,
  requireRole,
  type CurrentUser,
} from "@/lib/auth/session";
import type { CardType } from "@/lib/constants";
import { currentTime, todayIST } from "@/lib/data/stock";
import type { T } from "@/lib/i18n/translate";
import { countUnread } from "@/lib/notifications/unread";
import { createClient } from "@/lib/supabase/server";
import { pickCardInfo } from "@/lib/validations/card-info";
import {
  describeOpenStatus,
  getOpenStatus,
  type OpenStatusTone,
} from "@/lib/utils/open-status";

/** The customer's own profile row (RLS: a user reads only their own). */
export async function requireCustomer() {
  const user: CurrentUser = await requireRole(["user"]);
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "full_name, email, avatar_url, phone, card_type, district, place, lat, lng, selected_shop_id, preferred_language, onboarded",
    )
    .eq("id", user.id)
    .single();
  if (!profile) throw new Error("Profile not found");
  return { user, profile };
}

// ------------------------------------------------------------ shop select

export type ShopOption = {
  id: string;
  shop_name: string;
  ard_number: string;
  place: string;
  district: string;
  photo_url: string | null;
  distanceKm: number | null;
  open: { tone: OpenStatusTone; text: string };
};

const SHOP_COLUMNS =
  "id, shop_name, ard_number, place, district, photo_url, opening_time, closing_time, lunch_break_start, lunch_break_end, weekly_off";

const NEARBY_RADIUS_KM = 10;

/**
 * Approved shops for /shops/select (Phase 6 Q1):
 *   - a search word  -> every approved shop matching name / ARD / place;
 *   - a location     -> shops within 10 km, nearest first (nearby_shops);
 *     none nearby    -> the customer's district (noneNearby = true);
 *   - otherwise      -> the customer's district.
 * RLS returns approved shops only, whatever we ask for.
 */
export async function getSelectableShops(params: {
  search: string;
  lat: number | null;
  lng: number | null;
  district: string | null;
  /** The visitor's language, for the open/closed badge (Phase 11). */
  t?: T;
}): Promise<{
  shops: ShopOption[];
  mode: "search" | "nearby" | "district";
  noneNearby: boolean;
}> {
  const supabase = await createClient();
  let mode: "search" | "nearby" | "district" = "district";
  let noneNearby = false;
  const distances = new Map<string, number>();

  let query = supabase
    .from("shops")
    .select(SHOP_COLUMNS)
    .eq("status", "approved")
    .order("shop_name")
    .limit(100);

  if (params.search) {
    mode = "search";
    const q = params.search;
    query = query.or(
      `shop_name.ilike.%${q}%,ard_number.ilike.%${q}%,place.ilike.%${q}%`,
    );
  } else if (params.lat !== null && params.lng !== null) {
    const { data: nearby } = await supabase.rpc("nearby_shops", {
      p_lat: params.lat,
      p_lng: params.lng,
      p_radius_km: NEARBY_RADIUS_KM,
    });
    if (nearby && nearby.length > 0) {
      mode = "nearby";
      for (const shop of nearby) distances.set(shop.id, shop.distance_km);
      query = query.in("id", [...distances.keys()]);
    } else {
      noneNearby = true;
    }
  }
  if (mode === "district") {
    if (!params.district) return { shops: [], mode, noneNearby };
    query = query.eq("district", params.district);
  }

  const { data: rows } = await query;
  const shops = rows ?? [];

  // Open / closed badge: today's holidays for these shops, then the same
  // pure function the dashboard uses.
  const today = todayIST();
  const { data: holidays } = shops.length
    ? await supabase
        .from("shop_holidays")
        .select("shop_id, date, reason, kind, opening_time, closing_time")
        .in(
          "shop_id",
          shops.map((s) => s.id),
        )
        .gte("date", today)
        .lte("date", formatDay(addDays(parseISO(today), 7)))
    : { data: [] };

  const now = currentTime();
  const options = shops.map((shop) => ({
    id: shop.id,
    shop_name: shop.shop_name,
    ard_number: shop.ard_number,
    place: shop.place,
    district: shop.district,
    photo_url: shop.photo_url,
    distanceKm: distances.get(shop.id) ?? null,
    open: describeOpenStatus(
      getOpenStatus(
        shop,
        (holidays ?? []).filter((h) => h.shop_id === shop.id),
        now,
      ),
      params.t,
    ),
  }));
  if (mode === "nearby") {
    options.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }
  return { shops: options, mode, noneNearby };
}

function formatDay(date: Date): string {
  return formatInTimeZone(date, "UTC", "yyyy-MM-dd");
}

// ------------------------------------------------------------ home page

/** Everything /home shows for the customer's selected shop, in one go. */
export async function getHomeData(shopId: string, cardType: CardType) {
  const supabase = await createClient();
  const today = todayIST();
  const weekAhead = formatDay(addDays(parseISO(today), 7));

  const [shop, banners, announcements, holidays, entitlements, shopEntries] =
    await Promise.all([
      supabase.from("shops").select("*").eq("id", shopId).maybeSingle(),
      // RLS already hides inactive / out-of-date banners from customers.
      // Max 5 active per shop (DB trigger); the limit is just a safety net.
      supabase
        .from("banners")
        .select("id, image_url, title, link_text")
        .eq("shop_id", shopId)
        .order("created_at", { ascending: false })
        .limit(5),
      announcementsQuery(supabase, shopId, cardType).limit(3),
      supabase
        .from("shop_holidays")
        .select("id, date, reason, kind, opening_time, closing_time")
        .eq("shop_id", shopId)
        .gte("date", today)
        .lte("date", weekAhead)
        .order("date"),
      supabase
        .from("entitlements")
        .select(
          "id, quantity_text, price_text, notes, item:items(name_en, name_ml, sort_order, is_active)",
        )
        .eq("card_type", cardType),
      // The shop's own board for this card (board Step 2), if it wrote one.
      supabase
        .from("shop_entitlements")
        .select(
          "id, quantity_text, price_text, item:items(name_en, name_ml, sort_order, is_active)",
        )
        .eq("shop_id", shopId)
        .eq("card_type", cardType),
    ]);

  // Decision: "all or nothing" per card. If the shop wrote anything for
  // this card, only the shop's list; otherwise the Super Admin's default.
  // (Hidden items are dropped first, so they never decide which list.)
  const card = pickCardInfo(
    (shopEntries.data ?? [])
      .filter((e) => e.item?.is_active)
      .map((e) => ({ ...e, notes: null })),
    (entitlements.data ?? []).filter((e) => e.item?.is_active),
  );

  return {
    shop: shop.data,
    banners: banners.data ?? [],
    announcements: announcements.data ?? [],
    holidays: holidays.data ?? [],
    entitlements: card.rows.sort(
      (a, b) => (a.item?.sort_order ?? 0) - (b.item?.sort_order ?? 0),
    ),
  };
}

/** The customer's own review and own OPEN reports for this shop. */
export async function getMyFeedback(shopId: string, userId: string) {
  const supabase = await createClient();
  const [review, reports] = await Promise.all([
    supabase
      .from("reviews")
      .select("rating, comment, is_hidden")
      .eq("shop_id", shopId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("stock_reports")
      .select("stock_id")
      .eq("shop_id", shopId)
      .eq("user_id", userId)
      .eq("status", "open"),
  ]);
  return {
    review: review.data,
    reportedStockIds: (reports.data ?? [])
      .map((r) => r.stock_id)
      .filter((id): id is string => id !== null),
  };
}

/**
 * A shop's announcements meant for this card type:
 * target_card_types NULL = everyone, otherwise it must contain the card.
 */
function announcementsQuery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  shopId: string,
  cardType: CardType,
) {
  return supabase
    .from("announcements")
    .select("id, title, body, type, created_at")
    .eq("shop_id", shopId)
    .or(`target_card_types.is.null,target_card_types.cs.{${cardType}}`)
    .order("created_at", { ascending: false });
}

/** /notifications: the latest 50 announcements for this customer. */
export async function getAnnouncements(shopId: string, cardType: CardType) {
  const supabase = await createClient();
  const { data } = await announcementsQuery(supabase, shopId, cardType).limit(
    50,
  );
  return data ?? [];
}

// ------------------------------------------------------- unread badge

/**
 * For the red number on the Notifications tab. null = no badge (not a
 * customer, or no shop / card chosen yet). Never redirects: it sits in the
 * shared navigation bar.
 */
export async function getUnreadInfo() {
  const user = await getCurrentUser();
  if (!user || user.role !== "user") return null;
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("selected_shop_id, card_type, notifications_seen_at")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.selected_shop_id || !profile.card_type) return null;

  return {
    shopId: profile.selected_shop_id,
    cardType: profile.card_type,
    seenAt: profile.notifications_seen_at,
    count: await countUnread(
      supabase,
      profile.selected_shop_id,
      profile.card_type,
      profile.notifications_seen_at,
    ),
  };
}
