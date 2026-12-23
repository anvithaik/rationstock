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
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.pages.scanButton")}
      description={t("owner.pages.scanDesc")}
      actions={
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowLeftIcon aria-hidden />
          {t("owner.pages.stockTitle")}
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
