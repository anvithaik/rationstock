import { PencilLineIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageFrame } from "@/components/shared/page-frame";
import { CardStockView } from "@/components/stock/card-stock-view";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { currentTime, getShopStock } from "@/lib/data/stock";

export default function Page() {
  return (
    <PageFrame
      title="Card-wise stock"
      description="What each card holder sees for your shop."
      actions={
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ variant: "outline" })}
        >
          <PencilLineIcon aria-hidden />
          Update stock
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
