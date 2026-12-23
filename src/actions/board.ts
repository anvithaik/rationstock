"use server";

import { revalidatePath } from "next/cache";

import { effectiveCardInfo, mergeCardInfo } from "@/lib/board/scan";
import { getCardInfoEditorData, writeCardInfo } from "@/lib/data/card-info";
import { requireMyApprovedShop } from "@/lib/data/shops";
import {
  writeStockRows,
  type ArrivalGroup,
  type StockSaveResult,
} from "@/lib/data/stock-write";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { boardSaveSchema, type BoardSaveInput } from "@/lib/validations/board";

/**
 * Board scan "Confirm & Save" (board Step 4):
 *   1. ticked stock rows -> the same write as the grid, source 'photo';
 *   2. ticked card-info changes -> per card, today's list (shop or default)
 *      with the changes applied, saved as the shop's own list;
 *   3. the voice_logs row is marked confirmed (accuracy reports).
 * Returns the newly arrived items, so the page can ask "Notify customers?".
 */
export async function saveBoardScan(
  input: BoardSaveInput,
): Promise<StockSaveResult> {
  const t = await getT();
  const parsed = boardSaveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: t.maybe(
        parsed.error.issues[0]?.message ?? "owner.act.checkValues",
      ),
    };
  }
  const shop = await requireMyApprovedShop();
  const { stock, cardInfo, logId } = parsed.data;

  let arrivals: ArrivalGroup[] = [];
  if (stock.length > 0) {
    const result = await writeStockRows(shop.id, stock, "photo");
    if (!result.ok) return result;
    arrivals = result.data.arrivals;
  }

  if (cardInfo.length > 0) {
    const { shopEntries, defaultEntries } = await getCardInfoEditorData(
      shop.id,
    );
    const now = effectiveCardInfo(shopEntries, defaultEntries);
    for (const cardType of new Set(cardInfo.map((c) => c.cardType))) {
      const rows = mergeCardInfo(
        now.filter((e) => e.card_type === cardType),
        cardInfo.filter((c) => c.cardType === cardType),
      );
      if (!(await writeCardInfo(shop.id, cardType, rows))) {
        return {
          ok: false,
          message:
            stock.length > 0
              ? t("owner.act.boardCardAfterStock")
              : t("owner.act.boardCardFailed"),
        };
      }
    }
    revalidatePath("/dashboard/card-info");
  }

  if (logId) {
    const supabase = await createClient();
    // voice_logs_guard lets the owner change ONLY this flag.
    await supabase
      .from("voice_logs")
      .update({ confirmed: true })
      .eq("id", logId)
      .eq("shop_id", shop.id);
  }
  revalidatePath("/dashboard/stock");
  return { ok: true, data: { arrivals } };
}
