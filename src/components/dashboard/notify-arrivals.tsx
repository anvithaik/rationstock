"use client";

import { createContext, useCallback, useContext, useState } from "react";

import { notifyStockArrival } from "@/actions/announcements";
import { NotifyCustomersDialog } from "@/components/dashboard/notify-customers-dialog";
import { useT } from "@/components/i18n/language-provider";
import { CARD_TYPES, type CardType } from "@/lib/constants";
import type { ArrivalGroup } from "@/lib/data/stock-write";
import type { T } from "@/lib/i18n/translate";
import { stockArrivalText } from "@/lib/push/messages";

/**
 * After a stock save (grid OR voice), ask "Notify customers?" when items
 * newly arrived (decision). Nothing arrived → no prompt.
 *
 * Why a Provider (a box around the page) instead of a dialog inside the
 * grid: the grid is rebuilt after every save (router.refresh + key), which
 * would throw away a dialog living inside it. The provider sits OUTSIDE,
 * so the prompt survives the refresh.
 */
const AskToNotify = createContext<(groups: ArrivalGroup[]) => void>(() => {});

/** Call with the `arrivals` a stock save returned. */
export const useAskToNotify = () => useContext(AskToNotify);

function cardsText(cards: CardType[], t: T): string {
  if (cards.length === CARD_TYPES.length) return t("owner.notify.allHolders");
  return t("owner.notify.someHolders", { cards: cards.join(", ") });
}

export function NotifyArrivalsProvider({
  shopName,
  children,
}: {
  shopName: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const [groups, setGroups] = useState<ArrivalGroup[]>([]);
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);

  const ask = useCallback((next: ArrivalGroup[]) => {
    if (next.length === 0) return;
    setGroups(next);
    setRound((r) => r + 1); // fresh dialog state every time
    setOpen(true);
  }, []);

  // Every arrived item once (for the "Edit text" starting point).
  const allItems = [
    ...new Map(
      groups.flatMap((g) => g.items).map((item) => [item.nameEn, item]),
    ).values(),
  ];

  return (
    <AskToNotify.Provider value={ask}>
      {children}
      {groups.length > 0 && (
        <NotifyCustomersDialog
          key={round}
          open={open}
          onOpenChange={setOpen}
          heading={t("owner.notify.stockTitle")}
          previews={groups.map((g) => ({
            to: cardsText(g.cardTypes, t),
            text: stockArrivalText(shopName, g.items),
          }))}
          editSeed={stockArrivalText(shopName, allItems)}
          onSend={(custom) =>
            notifyStockArrival({
              groups: groups.map(({ cardTypes, itemIds }) => ({
                cardTypes,
                itemIds,
              })),
              custom,
            })
          }
        />
      )}
    </AskToNotify.Provider>
  );
}
