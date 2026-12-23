import { Suspense } from "react";

import { CustomerOnboardingForm } from "@/components/onboarding/customer-onboarding-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { isKeralaDistrict } from "@/lib/constants";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const t = await getT();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("onboarding.aboutYou")}</h1>
        <p className="text-muted-foreground">{t("onboarding.aboutYouBody")}</p>
      </div>
      {/* The form needs the user's saved profile -> loads per request. */}
      <Suspense fallback={<FormSkeleton />}>
        <FormWithProfile />
      </Suspense>
    </main>
  );
}

async function FormWithProfile() {
  const user = await requireRole(["user"]);
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("card_type, district, place, phone, lat, lng, preferred_language")
    .eq("id", user.id)
    .maybeSingle();

  // Pre-fill if the user comes back to change something. The language
  // starts as the one the app is in now (the switch on this screen).
  const { lang } = await getT();
  return (
    <CustomerOnboardingForm
      defaultValues={{
        cardType: profile?.card_type ?? undefined,
        district: isKeralaDistrict(profile?.district)
          ? profile.district
          : undefined,
        place: profile?.place ?? "",
        phone: profile?.phone ?? "",
        lat: profile?.lat ?? null,
        lng: profile?.lng ?? null,
        preferredLanguage: lang,
      }}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-6 w-40" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
