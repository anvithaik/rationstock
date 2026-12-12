import { Suspense } from "react";

import { CardInfoEditor } from "@/components/dashboard/card-info-editor";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { getCardInfoEditorData } from "@/lib/data/card-info";
import { requireMyApprovedShop } from "@/lib/data/shops";

export default function Page() {
  return (
    <PageFrame
      title="Card info"
      description="Like your shop board: how much each card gets this month, and the rate."
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        }
      >
        <CardInfo />
      </Suspense>
    </PageFrame>
  );
}

async function CardInfo() {
  const shop = await requireMyApprovedShop();
  const data = await getCardInfoEditorData(shop.id);
  return <CardInfoEditor {...data} />;
}
