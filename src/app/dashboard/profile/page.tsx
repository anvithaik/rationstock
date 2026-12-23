import { Suspense } from "react";

import { PageFrame } from "@/components/shared/page-frame";
import { ShopRegistrationForm } from "@/components/shop/shop-registration-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { shopToFormInput } from "@/lib/validations/shop";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.profile")}
      description={t("owner.pages.profileDesc")}
    >
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
        <Profile />
      </Suspense>
    </PageFrame>
  );
}

async function Profile() {
  const shop = await requireMyApprovedShop();
  return (
    <ShopRegistrationForm
      mode="profile"
      shopId={shop.id}
      // The declaration was accepted at registration; the profile hides it.
      defaultValues={{ ...shopToFormInput(shop), declaration: true }}
      currentPhotoUrl={shop.photo_url}
    />
  );
}
