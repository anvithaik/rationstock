import "server-only";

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
