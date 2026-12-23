"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import type { CardType } from "@/lib/constants";
import { writeCardInfo } from "@/lib/data/card-info";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  cardInfoFormSchema,
  type CardInfoFormInput,
} from "@/lib/validations/card-info";

/**
 * Saves one card tab of the shop's board. Filled rows are inserted or
 * updated; empty rows are deleted. If every row is empty, the shop has
 * nothing for this card and customers see the default list again.
 * RLS (owns_shop) also checks that this is the owner's approved shop.
 */
export async function saveCardInfo(
  input: CardInfoFormInput,
): Promise<ActionResult> {
  const t = await getT();
  const parsed = cardInfoFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(
        parsed.error.issues[0]?.message ?? "owner.act.checkBoxes",
      ),
    };
  }
  const shop = await requireMyApprovedShop();
  const { cardType, rows } = parsed.data;
  if (!(await writeCardInfo(shop.id, cardType, rows)))
    return { ok: false, message: t("common.couldNotSave") };

  revalidatePath("/dashboard/card-info");
  return { ok: true };
}

/** "Use the default list": removes the shop's own rows for one card. */
export async function resetCardInfo(cardType: CardType): Promise<ActionResult> {
  const t = await getT();
  const parsed = cardInfoFormSchema.shape.cardType.safeParse(cardType);
  if (!parsed.success) return { ok: false, message: t("common.couldNotSave") };
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { error } = await supabase
    .from("shop_entitlements")
    .delete()
    .eq("shop_id", shop.id)
    .eq("card_type", parsed.data);
  if (error) return { ok: false, message: t("common.couldNotSave") };
  revalidatePath("/dashboard/card-info");
  return { ok: true };
}
