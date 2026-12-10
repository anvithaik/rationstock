import "server-only";

import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type ShopRow = Database["public"]["Tables"]["shops"]["Row"];

/** The shop owned by this user (any status), or null. RLS allows own shop. */
export async function getMyShop(userId: string): Promise<ShopRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shops")
    .select("*")
    .eq("owner_id", userId)
    .maybeSingle();
  return data;
}

/**
 * For the shop dashboard: the logged-in owner's APPROVED shop.
 * (proxy.ts already checks this; pages and actions check again here.)
 */
export async function requireMyApprovedShop(): Promise<ShopRow> {
  const user = await requireRole(["shop_admin"]);
  const shop = await getMyShop(user.id);
  if (!shop || shop.status !== "approved") redirect("/register-shop/status");
  return shop;
}
