import { PencilLineIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageFrame } from "@/components/shared/page-frame";
import { CardStockView } from "@/components/stock/card-stock-view";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { currentTime, getShopStock } from "@/lib/data/stock";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.cardStock")}
      description={t("owner.pages.cardStockDesc")}
      actions={
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ variant: "outline" })}
        >
          <PencilLineIcon aria-hidden />
          {t("owner.overview.tileStock")}
        </Link>
      }
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        }
      >
        <CardStock />
      </Suspense>
    </PageFrame>
  );
}

async function CardStock() {
  const shop = await requireMyApprovedShop();
  const { items, cells } = await getShopStock(shop.id);
  return <CardStockView items={items} cells={cells} now={currentTime()} />;
}
