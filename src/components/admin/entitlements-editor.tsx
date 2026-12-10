"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { saveEntitlements } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CARD_TYPE_INFO, CARD_TYPES, type CardType } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Row = {
  itemId: string;
  quantityText: string;
  priceText: string;
  notes: string;
};

export type EntitlementItem = { id: string; nameEn: string; nameMl: string };
export type SavedEntitlement = {
  card_type: CardType;
  item_id: string;
  quantity_text: string | null;
  price_text: string | null;
  notes: string | null;
};

/**
 * What each card type is entitled to (quantity + price per item).
 * Free text on purpose: government orders change and use many formats
 * ("5 kg per member", "Free", "₹4/kg"). One "Save" per card type.
 */
export function EntitlementsEditor({
  items,
  saved,
}: {
  items: EntitlementItem[];
  saved: SavedEntitlement[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState<Record<CardType, Row[]>>(() => {
    const initial = {} as Record<CardType, Row[]>;
    for (const cardType of CARD_TYPES) {
      initial[cardType] = items.map((item) => {
        const found = saved.find(
          (e) => e.card_type === cardType && e.item_id === item.id,
        );
        return {
          itemId: item.id,
          quantityText: found?.quantity_text ?? "",
          priceText: found?.price_text ?? "",
          notes: found?.notes ?? "",
        };
      });
    }
    return initial;
  });

  function update(
    cardType: CardType,
    index: number,
    field: keyof Omit<Row, "itemId">,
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
    startTransition(async () => {
      const result = await saveEntitlements({
        cardType,
        rows: rows[cardType],
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(`${cardType} entitlements saved.`);
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        Add an active item first.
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

      {CARD_TYPES.map((cardType) => (
        <TabsContent
          key={cardType}
          value={cardType}
          className="flex flex-col gap-3"
        >
          <p className="text-sm text-muted-foreground">
            {CARD_TYPE_INFO[cardType].name} ({CARD_TYPE_INFO[cardType].colourEn}
            ). Leave a row empty if this card gets nothing of that item.
          </p>
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, index) => {
                  const row = rows[cardType][index];
                  if (!row) return null;
                  const label = `${item.nameEn} (${cardType})`;
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {item.nameEn}
                        <span className="block text-xs text-muted-foreground">
                          {item.nameMl}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Input
                          className="min-w-40"
                          placeholder="e.g. 5 kg per member"
                          maxLength={100}
                          aria-label={`${label} quantity`}
                          value={row.quantityText}
                          onChange={(e) =>
                            update(
                              cardType,
                              index,
                              "quantityText",
                              e.target.value,
                            )
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="min-w-28"
                          placeholder="e.g. Free"
                          maxLength={50}
                          aria-label={`${label} price`}
                          value={row.priceText}
                          onChange={(e) =>
                            update(cardType, index, "priceText", e.target.value)
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="min-w-40"
                          maxLength={200}
                          aria-label={`${label} notes`}
                          value={row.notes}
                          onChange={(e) =>
                            update(cardType, index, "notes", e.target.value)
                          }
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Button
            className="self-start"
            onClick={() => save(cardType)}
            disabled={pending}
          >
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            Save {cardType} entitlements
          </Button>
        </TabsContent>
      ))}
    </Tabs>
  );
}
