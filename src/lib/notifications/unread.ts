import type { SupabaseClient } from "@supabase/supabase-js";

import type { CardType } from "@/lib/constants";
import type { Database } from "@/types/database";

/**
 * How many announcements the customer hasn't seen yet: their shop's
 * announcements for their card (or for all cards), created after they last
 * opened /notifications. Same filter as the Notifications list.
 *
 * Works with BOTH Supabase clients (server and browser), so the first
 * number comes from the server and later updates from the browser.
 * `head: true` = only the count comes back, not the rows (cheap).
 */
export async function countUnread(
  supabase: SupabaseClient<Database>,
  shopId: string,
  cardType: CardType,
  seenAt: string,
): Promise<number> {
  const { count } = await supabase
    .from("announcements")
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shopId)
    .or(`target_card_types.is.null,target_card_types.cs.{${cardType}}`)
    .gt("created_at", seenAt);
  return count ?? 0;
}

/** "3" … "9", then "9+" (a badge must stay small). */
export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}
