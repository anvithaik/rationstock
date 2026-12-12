import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { NotifyArrivalsProvider } from "@/components/dashboard/notify-arrivals";
import { PageFrame } from "@/components/shared/page-frame";
import { BoardScan } from "@/components/stock/board-scan";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCardInfoEditorData } from "@/lib/data/card-info";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getShopStock } from "@/lib/data/stock";
import { aiCallsLeftToday } from "@/lib/data/voice";

export default function Page() {
  return (
    <PageFrame
      title="Scan board photo"
      description="Photograph your shop board; AI fills in the stock and card info for you to check."
      actions={
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowLeftIcon aria-hidden />
          Stock update
        </Link>
      }
    >
      <Suspense
        fallback={<Skeleton className="h-72 w-full max-w-xl rounded-xl" />}
      >
        <Scan />
      </Suspense>
    </PageFrame>
  );
}

async function Scan() {
  const shop = await requireMyApprovedShop();
  const [{ items, cells }, cardInfo, aiLeft] = await Promise.all([
    getShopStock(shop.id),
    getCardInfoEditorData(shop.id),
    aiCallsLeftToday(shop.id),
  ]);
  return (
    <NotifyArrivalsProvider shopName={shop.shop_name}>
      <BoardScan
        items={items}
        cells={cells}
        shopCardInfo={cardInfo.shopEntries}
        defaultCardInfo={cardInfo.defaultEntries}
        initialAiLeft={aiLeft}
      />
    </NotifyArrivalsProvider>
  );
}
