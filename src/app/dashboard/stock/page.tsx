import { CameraIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { NotifyArrivalsProvider } from "@/components/dashboard/notify-arrivals";
import { SpecialNoteForm } from "@/components/dashboard/special-note-form";
import { PageFrame } from "@/components/shared/page-frame";
import { StockGrid } from "@/components/stock/stock-grid";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import {
  currentTime,
  getShopStock,
  getSpecialNote,
  todayIST,
} from "@/lib/data/stock";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/utils/freshness";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.pages.stockTitle")}
      description={t("owner.pages.stockDesc")}
      actions={
        <Link
          href="/dashboard/stock/scan"
          // Bigger and on the right, also when it wraps below the title on
          // a phone (user's request, 2026-12-12).
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "ml-auto h-11 px-4 text-base",
          )}
        >
          <CameraIcon aria-hidden />
          {t("owner.pages.scanButton")}
        </Link>
      }
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        }
      >
        <StockEditor />
      </Suspense>
    </PageFrame>
  );
}

async function StockEditor() {
  const shop = await requireMyApprovedShop();
  const t = await getT();
  const [{ items, cells }, special] = await Promise.all([
    getShopStock(shop.id),
    getSpecialNote(shop.id),
  ]);
  const lastUpdate = cells
    .map((cell) => cell.updated_at)
    .sort()
    .at(-1);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {lastUpdate
          ? t("owner.pages.lastSaved", {
              ago: timeAgo(lastUpdate, currentTime(), t.lang),
            })
          : t("owner.pages.notSaved")}
      </p>
      {special.hasSpecialItem && (
        <SpecialNoteForm key={special.note} initialNote={special.note} />
      )}
      {/* key: a fresh grid after every save (router.refresh brings new rows).
          The provider stays outside it, so "Notify customers?" survives. */}
      <NotifyArrivalsProvider shopName={shop.shop_name}>
        <StockGrid
          key={lastUpdate ?? "new"}
          items={items}
          cells={cells}
          today={todayIST()}
        />
      </NotifyArrivalsProvider>
    </div>
  );
}
