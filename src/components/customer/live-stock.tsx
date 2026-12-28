"use client";

import {
  ChevronDownIcon,
  ClockIcon,
  PackageCheckIcon,
  PackageXIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ReportStockDialog } from "@/components/customer/report-stock-dialog";
import { useT } from "@/components/i18n/language-provider";
import { RollingText } from "@/components/shared/rolling-text";
import {
  CardStockView,
  type CardStockCell,
  type CardStockItem,
} from "@/components/stock/card-stock-view";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CARD_TYPES, isItemUnit, type CardType } from "@/lib/constants";
import { saveSnapshot } from "@/lib/offline/snapshot";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/utils/freshness";
import { summarizeCardStock } from "@/lib/utils/stock-summary";
import { STOCK_STATUSES } from "@/lib/validations/stock";
import type { Database } from "@/types/database";

type StockRow = Database["public"]["Tables"]["stock"]["Row"];

/** A row from Realtime -> the shape the view uses (numbers may arrive as text). */
function toCell(row: Partial<StockRow>): CardStockCell | null {
  const status = STOCK_STATUSES.find((s) => s === row.status);
  const cardType = CARD_TYPES.find((c) => c === row.card_type);
  if (!row.id || !row.item_id || !row.updated_at || !status || !cardType) {
    return null;
  }
  const quantity =
    row.quantity === null || row.quantity === undefined
      ? null
      : Number(row.quantity);
  return {
    id: row.id,
    item_id: row.item_id,
    card_type: cardType,
    quantity: Number.isFinite(quantity) ? quantity : null,
    unit: isItemUnit(row.unit) ? row.unit : null,
    status,
    expected_date: row.expected_date ?? null,
    updated_at: row.updated_at,
  };
}

const FLASH_MS = 4000;

/**
 * "Stock for MY card" + the other cards in collapsed tabs, kept up to date
 * with Supabase Realtime: when the shop saves, changed rows update here
 * within a second and glow briefly. Realtime follows RLS, so only stock the
 * user may read arrives.
 */
export function LiveStock({
  shopId,
  shopName,
  myCard,
  items,
  initialCells,
  initialNow,
  initialReported,
}: {
  shopId: string;
  /** Saved with the offline snapshot ("last saved stock of <shop>"). */
  shopName: string;
  myCard: CardType;
  items: CardStockItem[];
  initialCells: CardStockCell[];
  /** Server time (ISO) for the first render; then a clock ticks here. */
  initialNow: string;
  initialReported: string[];
}) {
  const t = useT();
  // Item names follow the app's language (Phase 11).
  const language = t.lang;
  const [cells, setCells] = useState(initialCells);
  const [now, setNow] = useState(() => new Date(initialNow));
  const [flashing, setFlashing] = useState<ReadonlySet<string>>(new Set());
  const [reported, setReported] = useState<ReadonlySet<string>>(
    () => new Set(initialReported),
  );
  const [live, setLive] = useState(false);

  // Keep the latest stock in this phone, for the /offline page (Phase 9).
  useEffect(() => {
    saveSnapshot({
      savedAt: new Date().toISOString(),
      shopName,
      myCard,
      language,
      items: items.map(({ id, name_en, name_ml }) => ({
        id,
        name_en,
        name_ml,
      })),
      cells,
    });
  }, [shopName, myCard, language, items, cells]);

  // "Updated 5 minutes ago" keeps counting while the page is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    // A UNIQUE channel name per subscription: React runs this effect twice in
    // development (Strict Mode), and Supabase hands back an existing channel
    // with the same name — the one that is just being closed — so a fixed
    // name would leave us with no live updates.
    const channel = supabase
      .channel(`stock-${shopId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stock",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const cell = toCell(payload.new as Partial<StockRow>);
          if (!cell) return;
          setCells((current) => [
            ...current.filter((c) => c.id !== cell.id),
            cell,
          ]);
          setNow(new Date());
          setFlashing((current) => new Set(current).add(cell.id));
          setTimeout(() => {
            setFlashing((current) => {
              const next = new Set(current);
              next.delete(cell.id);
              return next;
            });
          }, FLASH_MS);
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [shopId]);

  const nameOf = (itemId: string) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) return "";
    return language === "ml" ? item.name_ml : item.name_en;
  };

  const itemCount = (n: number) =>
    t(n === 1 ? "stock.itemsOne" : "stock.itemsOther", { n });

  const otherCards = CARD_TYPES.filter((c) => c !== myCard);
  const summary = summarizeCardStock(
    cells,
    myCard,
    new Set(items.map((i) => i.id)),
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Three live numbers for MY card (real rows, updated by Realtime) */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryTile
          icon={PackageCheckIcon}
          iconClass="bg-stock-available text-white"
          label={t("stock.availableNow")}
          value={itemCount(summary.available)}
        />
        <SummaryTile
          icon={PackageXIcon}
          iconClass="bg-stock-out text-white"
          label={t("stock.out")}
          value={itemCount(summary.outOfStock)}
        />
        <SummaryTile
          icon={ClockIcon}
          iconClass="bg-secondary text-secondary-foreground"
          label={t("stock.lastUpdate")}
          value={
            summary.lastUpdate
              ? timeAgo(summary.lastUpdate, now, t.lang)
              : t("stock.noData")
          }
        />
      </div>
      <CardStockView
        items={items}
        cells={cells}
        now={now}
        cardTypes={[myCard]}
        language={language}
        highlightCard
        flashing={flashing}
        renderAction={(cell) => (
          <ReportStockDialog
            stockId={cell.id}
            itemName={nameOf(cell.item_id)}
            alreadyReported={reported.has(cell.id)}
            onReported={(id) => setReported((s) => new Set(s).add(id))}
          />
        )}
      />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{t("stock.disclaimer")}</span>
        {live && (
          <span className="flex items-center gap-1.5 text-stock-available">
            {/* pulsing dot: the page is receiving live updates */}
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-stock-available opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-stock-available" />
            </span>
            {t("stock.live")}
          </span>
        )}
      </p>

      {/* Other cards: collapsed by default (spec). */}
      <details className="group rounded-xl border bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium">
          {t("card.otherTypes")}
          <ChevronDownIcon
            className="size-5 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="px-4 pb-4">
          <Tabs defaultValue={otherCards[0]}>
            <TabsList>
              {otherCards.map((code) => (
                <TabsTrigger key={code} value={code} className="px-3">
                  {code}
                </TabsTrigger>
              ))}
            </TabsList>
            {otherCards.map((code) => (
              <TabsContent key={code} value={code} className="mt-3">
                <CardStockView
                  items={items}
                  cells={cells}
                  now={now}
                  cardTypes={[code]}
                  language={language}
                  flashing={flashing}
                />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </details>
    </div>
  );
}

/** One small white card with a round icon, like the reference design. */
function SummaryTile({
  icon: Icon,
  iconClass,
  label,
  value,
}: {
  icon: LucideIcon;
  iconClass: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border bg-card p-3 text-center shadow-sm">
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full",
          iconClass,
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
      <RollingText text={value} className="text-sm leading-tight font-bold" />
    </div>
  );
}
