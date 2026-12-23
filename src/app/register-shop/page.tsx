import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ShopRegistrationForm } from "@/components/shop/shop-registration-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { getMyShop } from "@/lib/data/shops";
import { shopToFormInput } from "@/lib/validations/shop";

/**
 * /register-shop
 *  - no shop yet        -> new registration form
 *  - rejected shop      -> the same form, filled in, to fix and resubmit (1A)
 *  - any other status   -> the status page (pending is read-only, Phase 3 Q4)
 */
export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<FormSkeleton />}>
        <RegisterShop />
      </Suspense>
    </main>
  );
}

async function RegisterShop() {
  const user = await requireUser();
  const shop = await getMyShop(user.id);
  const t = await getT();

  if (shop && shop.status !== "rejected") redirect("/register-shop/status");

  if (shop) {
    return (
      <>
        <Heading
          title={t("owner.shopStatus.fixTitle")}
          subtitle={t("owner.shopStatus.fixSubtitle")}
        />
        <Alert variant="destructive">
          <AlertTitle>{t("owner.shopStatus.rejectionReason")}</AlertTitle>
          <AlertDescription>
            {shop.rejection_reason ?? t("owner.shopStatus.noReason")}
          </AlertDescription>
        </Alert>
        <ShopRegistrationForm
          mode="resubmit"
          shopId={shop.id}
          defaultValues={shopToFormInput(shop)}
          currentPhotoUrl={shop.photo_url}
        />
      </>
    );
  }

  return (
    <>
      <Heading
        title={t("owner.shopStatus.registerTitle")}
        subtitle={t("owner.shopStatus.registerSubtitle")}
      />
      <ShopRegistrationForm
        mode="create"
        // Owner name pre-filled from the Google account.
        defaultValues={{ ownerName: user.fullName ?? "" }}
      />
    </>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-64" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}
