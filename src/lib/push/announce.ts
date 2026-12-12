import "server-only";

import { CARD_TYPES, type CardType } from "@/lib/constants";
import { langOf, type Lang, type MessageText } from "@/lib/push/messages";
import { sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Push one announcement to the shop's customers, then save how many devices
 * got it (announcements.push_sent_count — shown in the owner's list).
 *
 * Runs inside after(): the owner's page has ALREADY answered "Sent!", and
 * this keeps working in the background (the "post office" picture: the
 * owner drops the letter at the counter and leaves; the post office
 * delivers it afterwards).
 *
 * ⚠️ The CALLER must already have checked that the logged-in user owns the
 * shop (the announcement insert went through RLS). This uses the service
 * role to read the customers' push subscriptions.
 */
export async function pushToShopCustomers(options: {
  announcementId: string;
  shopId: string;
  /** null = every card type. */
  cardTypes: CardType[] | null;
  /** The message for one language (auto text) or the same for all (edited). */
  textFor: (lang: Lang) => MessageText;
}): Promise<void> {
  const admin = createAdminClient();
  try {
    const { data: audience, error } = await admin.rpc("shop_push_audience", {
      p_shop_id: options.shopId,
      p_card_types: options.cardTypes ?? [...CARD_TYPES],
    });
    if (error) throw new Error(error.message);

    const result = await sendPush(
      (audience ?? []).map((person) => ({
        userId: person.user_id,
        payload: {
          ...options.textFor(langOf(person.preferred_language)),
          url: "/notifications",
          tag: `announcement-${options.announcementId}`,
        },
      })),
    );

    await admin
      .from("announcements")
      .update({
        push_sent_count: result.sent,
        push_sent_at: new Date().toISOString(),
      })
      .eq("id", options.announcementId);
  } catch (error) {
    console.error(
      "Announcement push failed",
      options.announcementId,
      error instanceof Error ? error.message : error,
    );
    // Record "0 sent" so the owner's list doesn't say "Sending…" forever.
    await admin
      .from("announcements")
      .update({ push_sent_count: 0, push_sent_at: new Date().toISOString() })
      .eq("id", options.announcementId);
  }
}
