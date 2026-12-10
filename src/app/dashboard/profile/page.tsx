import { Suspense } from "react";

import { PageFrame } from "@/components/shared/page-frame";
import { ShopRegistrationForm } from "@/components/shop/shop-registration-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { shopToFormInput } from "@/lib/validations/shop";

export default function Page() {
  return (
    <PageFrame
      title="Shop profile"
      description="Timings, contact, location and photo. Changes show to customers right away."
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
