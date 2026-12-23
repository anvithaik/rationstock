import { ArrowRightLeftIcon, UserIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { NameForm } from "@/components/customer/name-form";
import { CustomerOnboardingForm } from "@/components/onboarding/customer-onboarding-form";
import { LogoutButton } from "@/components/shared/logout-button";
import { PushToggle } from "@/components/shared/push-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isKeralaDistrict } from "@/lib/constants";
import { requireCustomer } from "@/lib/data/customer";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const t = await getT();
  return (
    <main className="flex flex-col gap-6 px-4 py-6 md:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("profile.title")}</h1>
        {/* short gold line under the title (red/gold theme) */}
        <span className="h-1 w-12 rounded-full bg-secondary" aria-hidden />
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        }
      >
        <Profile />
      </Suspense>
    </main>
  );
}

async function Profile() {
  const { profile } = await requireCustomer();
  const t = await getT();
  const supabase = await createClient();
  const { data: shop } = profile.selected_shop_id
    ? await supabase
        .from("shops")
        .select("shop_name, ard_number, place")
        .eq("id", profile.selected_shop_id)
        .maybeSingle()
    : { data: null };

  return (
    <>
      {/* Name + Google photo (Phase 6 Q3: photo comes from Google only) */}
      <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- Google profile photo
              <img
                src={profile.avatar_url}
                alt=""
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            ) : (
              <UserIcon className="size-6 text-muted-foreground" aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {profile.full_name ?? t("profile.cardHolder")}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {profile.email}
            </p>
          </div>
        </div>
        <NameForm initialName={profile.full_name ?? ""} />
      </section>

      {/* My ration shop */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div>
          <p className="text-sm text-muted-foreground">{t("profile.myShop")}</p>
          <p className="font-semibold">
            {shop ? shop.shop_name : t("profile.notAvailable")}
          </p>
          {shop && (
            <p className="text-sm text-muted-foreground">
              {t("common.ard", { ard: shop.ard_number })} · {shop.place}
            </p>
          )}
        </div>
        <Link
          href="/shops/select"
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowRightLeftIcon aria-hidden />
          {t("home.changeShop")}
        </Link>
      </section>

      {/* Card type, place, location, language */}
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <h2 className="text-lg font-semibold">
          {t("profile.cardAndLanguage")}
        </h2>
        <CustomerOnboardingForm
          mode="profile"
          defaultValues={{
            cardType: profile.card_type ?? undefined,
            district: isKeralaDistrict(profile.district)
              ? profile.district
              : undefined,
            place: profile.place ?? "",
            phone: profile.phone ?? "",
            lat: profile.lat,
            lng: profile.lng,
            // The language the app is in now (the switch saves it too).
            preferredLanguage: t.lang,
          }}
        />
      </section>

      {/* Push notifications on/off for this device (Phase 8) */}
      <PushToggle audience="customer" />

      <section className="flex justify-end">
        <LogoutButton />
      </section>
    </>
  );
}
