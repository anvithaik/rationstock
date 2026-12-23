import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AnnouncementList } from "@/components/customer/announcement-list";
import { PushToggle } from "@/components/shared/push-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { getAnnouncements, requireCustomer } from "@/lib/data/customer";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <main className="flex flex-col gap-6 px-4 py-6 md:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("notificationsPage.title")}</h1>
        {/* short gold line under the title (red/gold theme) */}
        <span className="h-1 w-12 rounded-full bg-secondary" aria-hidden />
        <p className="text-muted-foreground">{t("notificationsPage.intro")}</p>
      </div>
      <PushToggle audience="customer" />
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        }
      >
        <Announcements />
      </Suspense>
    </main>
  );
}

async function Announcements() {
  const { profile } = await requireCustomer();
  if (!profile.selected_shop_id || !profile.card_type) {
    redirect("/shops/select");
  }
  const announcements = await getAnnouncements(
    profile.selected_shop_id,
    profile.card_type,
  );
  return <AnnouncementList announcements={announcements} />;
}
