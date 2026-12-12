import "server-only";

import { createClient } from "@/lib/supabase/server";

/** How many of the newest complaints the owner's page shows. */
const COMPLAINTS_SHOWN = 50;

/**
 * Complaints written about this shop in the app, newest first. Only the
 * text and the time: the owner does not see who wrote them (decision).
 */
export async function getShopComplaints(shopId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_complaints")
    .select("id, message, created_at")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(COMPLAINTS_SHOWN);
  return data ?? [];
}

/**
 * What the customer's Help page needs from their selected shop. RLS returns
 * nothing for a shop that is no longer approved.
 */
export async function getHelpShop(shopId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shops")
    .select(
      "shop_name, status, dso_phone, tso_phone, inspector_phone, complaint_book_available",
    )
    .eq("id", shopId)
    .maybeSingle();
  return data && data.status === "approved" ? data : null;
}
