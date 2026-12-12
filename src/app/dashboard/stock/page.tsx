import { Suspense } from "react";

import { NotifyArrivalsProvider } from "@/components/dashboard/notify-arrivals";
import { PageFrame } from "@/components/shared/page-frame";
import { StockGrid } from "@/components/stock/stock-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { currentTime, getShopStock, todayIST } from "@/lib/data/stock";
import { updatedAgo } from "@/lib/utils/freshness";

export default function Page() {
  return (
    <PageFrame
      title="Stock update"
      description="Set today's stock for each card type, then press Save all."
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
  const { items, cells } = await getShopStock(shop.id);
  const lastUpdate = cells
    .map((cell) => cell.updated_at)
    .sort()
    .at(-1);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {lastUpdate
          ? `Last saved: ${updatedAgo(lastUpdate, currentTime()).replace("Updated ", "")}`
          : "Not saved yet."}
      </p>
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
