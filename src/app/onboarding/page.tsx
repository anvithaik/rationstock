import { ChevronRightIcon, IdCardIcon, StoreIcon } from "lucide-react";
import Link from "next/link";

import { getT } from "@/lib/i18n/server";
import { createT, type TKey } from "@/lib/i18n/translate";

/**
 * First screen after a new user logs in: "who are you?"
 * proxy.ts only lets a card holder who hasn't finished onboarding see it.
 * Each choice is also written small in the OTHER language, so a person
 * who logged in with the "wrong" language still knows which one to tap.
 */
export default async function Page() {
  const t = await getT();
  const other = createT(t.lang === "ml" ? "en" : "ml");
  const choice = (key: TKey) => ({ title: t(key), titleOther: other(key) });
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("onboarding.welcome")}</h1>
        <p className="text-muted-foreground">{t("onboarding.welcomeBody")}</p>
      </div>

      <div className="flex flex-col gap-4">
        <ChoiceCard
          href="/onboarding/customer"
          icon={<IdCardIcon className="size-7" aria-hidden />}
          {...choice("onboarding.haveCard")}
          otherLang={other.lang}
          description={t("onboarding.haveCardBody")}
        />
        <ChoiceCard
          href="/register-shop"
          icon={<StoreIcon className="size-7" aria-hidden />}
          {...choice("onboarding.ownShop")}
          otherLang={other.lang}
          description={t("onboarding.ownShopBody")}
        />
      </div>
    </main>
  );
}

function ChoiceCard({
  href,
  icon,
  title,
  titleOther,
  otherLang,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  titleOther: string;
  otherLang: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-xl border-2 p-4 transition-colors outline-none hover:border-primary hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-lg font-semibold">{title}</span>
        <span lang={otherLang} className="font-medium">
          {titleOther}
        </span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
      <ChevronRightIcon className="size-5 text-muted-foreground" aria-hidden />
    </Link>
  );
}
