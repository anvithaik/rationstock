import { Suspense } from "react";

import { NotifyArrivalsProvider } from "@/components/dashboard/notify-arrivals";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { VoiceAssistant } from "@/components/voice/voice-assistant";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getShopStock, todayIST } from "@/lib/data/stock";
import { aiCallsLeftToday } from "@/lib/data/voice";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.voice")}
      description={t("owner.pages.voiceDesc")}
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        }
      >
        <Voice />
      </Suspense>
    </PageFrame>
  );
}

async function Voice() {
  const shop = await requireMyApprovedShop();
  const [{ items, cells }, aiLeft] = await Promise.all([
    getShopStock(shop.id),
    aiCallsLeftToday(shop.id),
  ]);
  return (
    <NotifyArrivalsProvider shopName={shop.shop_name}>
      <VoiceAssistant
        items={items}
        cells={cells}
        initialAiLeft={aiLeft}
        today={todayIST()}
      />
    </NotifyArrivalsProvider>
  );
}
