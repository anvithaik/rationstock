import {
  BanIcon,
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppealForm } from "@/components/shop/appeal-form";
import { AppealHistory } from "@/components/shop/appeal-history";
import { ShopDetails } from "@/components/shop/shop-details";
import { SupportContact } from "@/components/shop/support-contact";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { getMyAppeals } from "@/lib/data/appeals";
import { getMyShop, type ShopRow } from "@/lib/data/shops";
import type { T } from "@/lib/i18n/translate";
import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export default async function Page() {
  const t = await getT();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">
        {t("owner.shopStatus.statusTitle")}
      </h1>
      <Suspense fallback={<StatusSkeleton />}>
        <ShopStatus />
      </Suspense>
    </main>
  );
}

async function ShopStatus() {
  const user = await requireUser();
  const shop = await getMyShop(user.id);
  if (!shop) redirect("/register-shop");
  const t = await getT();

  // Requests are only for a suspended shop (decision); load them only then.
  const appeals =
    shop.status === "suspended" ? await getMyAppeals(shop.id) : [];
  const hasOpenAppeal = appeals.some((appeal) => appeal.status === "open");

  return (
    <>
      <StatusBanner shop={shop} t={t} />

      {shop.status === "suspended" && (
        <>
          <SupportContact
            shopName={shop.shop_name}
            ardNumber={shop.ard_number}
            situation="My shop is suspended. Please check it again."
          />
          {/* Only one open request at a time (decision). */}
          {!hasOpenAppeal && <AppealForm />}
          <AppealHistory appeals={appeals} />
        </>
      )}

      {/* Rejected: contact buttons only; the fix is "Edit and resubmit". */}
      {shop.status === "rejected" && (
        <SupportContact
          shopName={shop.shop_name}
          ardNumber={shop.ard_number}
          situation="I have a question about my rejected registration."
        />
      )}

      <ShopDetails shop={shop} />
    </>
  );
}

function StatusBanner({ shop, t }: { shop: ShopRow; t: T }) {
  const noReason = t("owner.shopStatus.noReason");
  switch (shop.status) {
    case "pending":
      return (
        <Banner
          tone="amber"
          icon={<ClockIcon className="size-6" aria-hidden />}
          title={t("owner.shopStatus.pendingTitle")}
          text={t("owner.shopStatus.pendingText")}
        />
      );
    case "rejected":
      return (
        <Banner
          tone="red"
          icon={<XCircleIcon className="size-6" aria-hidden />}
          title={t("owner.shopStatus.rejectedTitle")}
          text={t("owner.shopStatus.reason", {
            reason: shop.rejection_reason ?? noReason,
          })}
          action={
            <Link href="/register-shop" className={buttonVariants()}>
              {t("owner.shopStatus.editResubmit")}
            </Link>
          }
        />
      );
    case "approved":
      return (
        <Banner
          tone="green"
          icon={<CheckCircle2Icon className="size-6" aria-hidden />}
          title={t("owner.shopStatus.approvedTitle")}
          text={t("owner.shopStatus.approvedText")}
          action={
            <Link href="/dashboard" className={buttonVariants()}>
              {t("owner.shopStatus.goDashboard")}
            </Link>
          }
        />
      );
    case "suspended":
      return (
        <Banner
          tone="red"
          icon={<BanIcon className="size-6" aria-hidden />}
          title={t("owner.shopStatus.suspendedTitle")}
          text={t("owner.shopStatus.suspendedText", {
            reason: shop.suspension_reason ?? noReason,
          })}
        />
      );
  }
}

const TONES = {
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  green: "border-green-300 bg-green-50 text-green-900",
  red: "border-red-300 bg-red-50 text-red-900",
} as const;

function Banner({
  tone,
  icon,
  title,
  text,
  action,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <section
      role="status"
      className={cn("flex flex-col gap-3 rounded-xl border-2 p-4", TONES[tone])}
    >
      <div className="flex items-start gap-3">
        {icon}
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p>{text}</p>
        </div>
      </div>
      {action}
    </section>
  );
}

function StatusSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
