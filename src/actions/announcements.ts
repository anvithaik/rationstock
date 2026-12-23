"use server";

import { after } from "next/server";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import type { CardType } from "@/lib/constants";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { todayIST } from "@/lib/data/stock";
import { pushToShopCustomers } from "@/lib/push/announce";
import {
  bilingualRecord,
  holidayText,
  stockArrivalText,
  workingDayText,
  type BilingualText,
  type MessageText,
} from "@/lib/push/messages";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  announcementSchema,
  notifyHolidaySchema,
  notifyStockSchema,
  type AnnouncementInput,
  type AnnouncementType,
  type CustomText,
  type NotifyHolidayInput,
  type NotifyStockInput,
} from "@/lib/validations/announcement";

/**
 * Announcements = the shop's notice board (customers see them on Home and
 * /notifications). With "send push", each one also goes to the customers'
 * phones in the background (after()).
 *
 * Security: the insert uses the NORMAL client, so RLS checks "is this the
 * owner of an approved shop?". Only after that succeeds do we start the
 * push, which uses the service role (lib/push/announce.ts).
 */

type NewAnnouncement = {
  shopId: string;
  type: AnnouncementType;
  cardTypes: CardType[] | null;
  record: MessageText; // what the list shows
  sendPush: boolean;
  /** Push text per language (auto) — or the same text for all (typed). */
  push: BilingualText | MessageText;
};

async function insertAndPush(a: NewAnnouncement): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .insert({
      shop_id: a.shopId,
      title: a.record.title,
      body: a.record.body,
      type: a.type,
      target_card_types: a.cardTypes,
      send_push: a.sendPush,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Saving announcement failed", error?.message);
    return false;
  }

  if (a.sendPush) {
    const push = a.push;
    after(() =>
      pushToShopCustomers({
        announcementId: data.id,
        shopId: a.shopId,
        cardTypes: a.cardTypes,
        textFor: (lang) => ("en" in push ? push[lang] : push),
      }),
    );
  }
  return true;
}

/** Owner-typed text: "Edited text goes to everyone as written" (decision). */
const asTyped = (text: CustomText): MessageText => ({
  title: text.title,
  body: text.body,
});

// ── 1. "New announcement" form ──────────────────────────────────────────────
export async function createAnnouncement(
  input: AnnouncementInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: t("common.checkForm") };
  }
  const shop = await requireMyApprovedShop();
  const text = asTyped(parsed.data);
  const saved = await insertAndPush({
    shopId: shop.id,
    type: parsed.data.type,
    cardTypes: parsed.data.cardTypes.length > 0 ? parsed.data.cardTypes : null,
    record: text,
    sendPush: parsed.data.sendPush,
    push: text,
  });
  return saved
    ? { ok: true }
    : { ok: false, message: t("common.couldNotSave") };
}

export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  const t = await getT();
  if (!z.uuid().safeParse(id).success) {
    return { ok: false, message: t("owner.act.invalidAnnouncement") };
  }
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", id)
    .eq("shop_id", shop.id);
  if (error) {
    return { ok: false, message: t("owner.act.couldNotDelete") };
  }
  return { ok: true };
}

// ── 2. "Notify customers?" after a stock save ───────────────────────────────
export async function notifyStockArrival(
  input: NotifyStockInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = notifyStockSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: t("owner.act.nothingToSend") };
  }
  const shop = await requireMyApprovedShop();
  const { groups, custom } = parsed.data;

  // Item names come from the database, not from the browser.
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, name_en, name_ml")
    .in("id", [...new Set(groups.flatMap((g) => g.itemIds))]);
  const byId = new Map((items ?? []).map((i) => [i.id, i]));

  // Edited text → ONE announcement to every card type that got stock.
  if (custom) {
    const text = asTyped(custom);
    const saved = await insertAndPush({
      shopId: shop.id,
      type: "stock_arrival",
      cardTypes: [...new Set(groups.flatMap((g) => g.cardTypes))],
      record: text,
      sendPush: true,
      push: text,
    });
    return saved
      ? { ok: true }
      : { ok: false, message: t("common.couldNotSend") };
  }

  // Auto text → one announcement per card-type group, so each customer
  // hears only about THEIR card's items, in THEIR language.
  for (const group of groups) {
    const names = group.itemIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [{ nameEn: item.name_en, nameMl: item.name_ml }] : [];
    });
    if (names.length === 0) continue;
    const auto = stockArrivalText(shop.shop_name, names);
    const saved = await insertAndPush({
      shopId: shop.id,
      type: "stock_arrival",
      cardTypes: group.cardTypes,
      record: bilingualRecord(auto),
      sendPush: true,
      push: auto,
    });
    if (!saved) return { ok: false, message: t("common.couldNotSend") };
  }
  return { ok: true };
}

// ── 3. "Tell customers?" after adding a holiday OR a special working day ────
export async function notifyHoliday(
  input: NotifyHolidayInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = notifyHolidaySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: t("owner.act.invalidHoliday") };

  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data: holiday } = await supabase
    .from("shop_holidays")
    .select("date, reason, kind, opening_time, closing_time")
    .eq("id", parsed.data.holidayId)
    .eq("shop_id", shop.id)
    .maybeSingle();
  if (!holiday) return { ok: false, message: t("owner.act.holidayNotFound") };
  if (holiday.date < todayIST()) {
    return { ok: false, message: t("owner.act.holidayPassed") };
  }

  const isWorking =
    holiday.kind === "working" && holiday.opening_time && holiday.closing_time;
  const auto = isWorking
    ? workingDayText(
        shop.shop_name,
        holiday.date,
        holiday.opening_time!,
        holiday.closing_time!,
        holiday.reason,
      )
    : holidayText(shop.shop_name, holiday.date, holiday.reason);
  const custom = parsed.data.custom ? asTyped(parsed.data.custom) : null;
  const saved = await insertAndPush({
    shopId: shop.id,
    // A working day is good news, not a holiday → shown as a "Notice".
    type: isWorking ? "general" : "holiday",
    cardTypes: null,
    record: custom ?? bilingualRecord(auto),
    sendPush: true,
    push: custom ?? auto,
  });
  return saved
    ? { ok: true }
    : { ok: false, message: t("common.couldNotSend") };
}
