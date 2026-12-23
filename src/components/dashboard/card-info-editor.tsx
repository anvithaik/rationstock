"use client";

import { Loader2Icon, RotateCcwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { resetCardInfo, saveCardInfo } from "@/actions/card-info";
import { useT } from "@/components/i18n/language-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  cardColour,
  CARD_TYPE_INFO,
  CARD_TYPES,
  type CardType,
} from "@/lib/constants";
import type { CardInfoEntry, CardInfoItem } from "@/lib/data/card-info";
import { OFFLINE_SAVE_MESSAGE, isOffline } from "@/lib/offline/network";
import { cn } from "@/lib/utils";
import {
  CARD_INFO_PRICE_MAX,
  CARD_INFO_QUANTITY_MAX,
} from "@/lib/validations/card-info";

type Row = { itemId: string; quantityText: string; priceText: string };

function rowsFrom(
  items: CardInfoItem[],
  entries: CardInfoEntry[],
  cardType: CardType,
): Row[] {
  return items.map((item) => {
    const found = entries.find(
      (e) => e.card_type === cardType && e.item_id === item.id,
    );
    return {
      itemId: item.id,
      quantityText: found?.quantity_text ?? "",
      priceText: found?.price_text ?? "",
    };
  });
}

/**
 * The shop board's card table: for each card, how much of each item it
 * gets this month and at what rate. A card the shop never saved starts
 * with the Civil Supplies default (the Super Admin's list); once saved,
 * customers with that card see only this shop's list (decision).
 */
export function CardInfoEditor({
  items,
  shopEntries,
  defaultEntries,
}: {
  items: CardInfoItem[];
  shopEntries: CardInfoEntry[];
  defaultEntries: CardInfoEntry[];
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [resetFor, setResetFor] = useState<CardType | null>(null);

  const hasOwn = (cardType: CardType) =>
    shopEntries.some((e) => e.card_type === cardType);

  const [rows, setRows] = useState<Record<CardType, Row[]>>(() => {
    const initial = {} as Record<CardType, Row[]>;
    for (const cardType of CARD_TYPES) {
      initial[cardType] = rowsFrom(
        items,
        hasOwn(cardType) ? shopEntries : defaultEntries,
        cardType,
      );
    }
    return initial;
  });

  function update(
    cardType: CardType,
    index: number,
    field: "quantityText" | "priceText",
    value: string,
  ) {
    setRows((current) => ({
      ...current,
      [cardType]: current[cardType].map((row, i) =>
        i === index ? { ...row, [field]: value } : row,
      ),
    }));
  }

  function save(cardType: CardType) {
    if (isOffline()) {
      toast.error(t(OFFLINE_SAVE_MESSAGE));
      return;
    }
    startTransition(async () => {
      const result = await saveCardInfo({ cardType, rows: rows[cardType] });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("owner.cardInfo.saved", { card: cardType }));
      router.refresh();
    });
  }

  function reset(cardType: CardType) {
    startTransition(async () => {
      const result = await resetCardInfo(cardType);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setRows((current) => ({
        ...current,
        [cardType]: rowsFrom(items, defaultEntries, cardType),
      }));
      setResetFor(null);
      toast.success(t("owner.cardInfo.resetDone", { card: cardType }));
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        {t("owner.cardInfo.noItems")}
      </p>
    );
  }

  return (
    <Tabs defaultValue={CARD_TYPES[0]}>
      <TabsList className="flex-wrap">
        {CARD_TYPES.map((code) => (
          <TabsTrigger key={code} value={code} className="gap-2">
            <span
              className={cn(
                "size-3 rounded-full",
                CARD_TYPE_INFO[code].badgeClass,
              )}
              aria-hidden
            />
            {code}
          </TabsTrigger>
        ))}
      </TabsList>

      {CARD_TYPES.map((cardType) => {
        const own = hasOwn(cardType);
        return (
          <TabsContent
            key={cardType}
            value={cardType}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">
                {CARD_TYPE_INFO[cardType].name} ({cardColour(cardType, t.lang)})
              </p>
              {own ? (
                <Badge className="bg-stock-available/15 text-foreground">
                  {t("owner.cardInfo.yourList")}
                </Badge>
              ) : (
                <Badge variant="outline">
                  {t("owner.cardInfo.defaultList")}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {own
                ? t("owner.cardInfo.ownBody")
                : t("owner.cardInfo.defaultBody")}{" "}
              {t("owner.cardInfo.emptyHint")}
            </p>

            <ul className="divide-y rounded-xl border bg-card">
              <li
                className="hidden gap-3 px-3 py-2 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[1fr_12rem_10rem]"
                aria-hidden
              >
                <span>{t("owner.cardInfo.item")}</span>
                <span>{t("owner.cardInfo.thisMonth")}</span>
                <span>{t("owner.cardInfo.rate")}</span>
              </li>
              {items.map((item, index) => {
                const row = rows[cardType][index];
                if (!row) return null;
                const [first, second] =
                  t.lang === "ml"
                    ? [item.nameMl, item.nameEn]
                    : [item.nameEn, item.nameMl];
                const ariaVars = { item: first, card: cardType };
                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-[1fr_12rem_10rem] sm:items-center sm:gap-3"
                  >
                    <span className="col-span-2 font-medium sm:col-span-1">
                      {first}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {second}
                      </span>
                    </span>
                    <Input
                      placeholder={t("owner.cardInfo.qtyPlaceholder")}
                      maxLength={CARD_INFO_QUANTITY_MAX}
                      aria-label={t("owner.cardInfo.qtyAria", ariaVars)}
                      value={row.quantityText}
                      onChange={(e) =>
                        update(cardType, index, "quantityText", e.target.value)
                      }
                    />
                    <Input
                      placeholder={t("owner.cardInfo.ratePlaceholder")}
                      maxLength={CARD_INFO_PRICE_MAX}
                      aria-label={t("owner.cardInfo.rateAria", ariaVars)}
                      value={row.priceText}
                      onChange={(e) =>
                        update(cardType, index, "priceText", e.target.value)
                      }
                    />
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => save(cardType)} disabled={pending}>
                {pending && (
                  <Loader2Icon className="animate-spin" aria-hidden />
                )}
                {t("owner.cardInfo.save", { card: cardType })}
              </Button>
              {own && (
                <AlertDialog
                  open={resetFor === cardType}
                  onOpenChange={(next) =>
                    !pending && setResetFor(next ? cardType : null)
                  }
                >
                  <AlertDialogTrigger
                    render={<Button variant="outline" disabled={pending} />}
                  >
                    <RotateCcwIcon aria-hidden />
                    {t("owner.cardInfo.useDefault")}
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        {t("owner.cardInfo.useDefaultTitle", {
                          card: cardType,
                        })}
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {t("owner.cardInfo.useDefaultBody", { card: cardType })}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={pending}>
                        {t("common.cancel")}
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => reset(cardType)}
                        disabled={pending}
                      >
                        {pending && (
                          <Loader2Icon className="animate-spin" aria-hidden />
                        )}
                        {t("owner.cardInfo.useDefaultConfirm")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
