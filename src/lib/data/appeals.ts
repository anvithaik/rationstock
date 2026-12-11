import "server-only";

import { createClient } from "@/lib/supabase/server";

/** The owner's requests for their shop, newest first (decision: max 10). */
export async function getMyAppeals(shopId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_appeals")
    .select("id, message, status, admin_reply, created_at, closed_at")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(10);
  return data ?? [];
}

/** Number of open requests (admin badge + overview). RLS: admin sees all. */
export async function countOpenAppeals(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("shop_appeals")
    .select("*", { count: "exact", head: true })
    .eq("status", "open");
  return count ?? 0;
}
