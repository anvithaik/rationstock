import Link from "next/link";
import { BellRing, Mic, Store } from "lucide-react";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandMark } from "@/components/shared/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import {
  APP_NAME,
  APP_TAGLINE,
  APP_TAGLINE_ML,
  CARD_TYPES,
  CARD_TYPE_INFO,
  cardTypeLabel,
} from "@/lib/constants";
import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * Public landing page (no login needed). Both taglines stay (the brand
 * line is bilingual); everything else follows the language switch.
 */
export default async function LandingPage() {
  const t = await getT();
  return (
    <main className="rs-stagger mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-12">
      <div className="-mt-8 -mb-4 flex justify-end">
        <LanguageToggle />
      </div>
      <section className="flex flex-col gap-4 text-center">
        <BrandMark className="rs-float mx-auto size-24" />
        <h1 className="text-4xl font-bold tracking-tight text-primary">
          {APP_NAME}
        </h1>
        <p className="text-xl font-medium">{APP_TAGLINE}</p>
        <p lang="ml" className="text-lg text-muted-foreground">
          {APP_TAGLINE_ML}
        </p>
        <p className="text-muted-foreground">{t("landing.intro")}</p>
        <div className="flex justify-center">
          <Link
            href="/login"
            className={cn(buttonVariants({ size: "lg" }), "rs-shine")}
          >
            {t("landing.getStarted")}
          </Link>
        </div>
      </section>

      <section aria-labelledby="features" className="grid gap-4 sm:grid-cols-3">
        <h2 id="features" className="sr-only">
          {t("landing.features")}
        </h2>
        <Feature
          icon={<Store aria-hidden />}
          title={t("landing.liveStatusTitle")}
        >
          {t("landing.liveStatusBody")}
        </Feature>
        <Feature icon={<Mic aria-hidden />} title={t("landing.voiceTitle")}>
          {t("landing.voiceBody")}
        </Feature>
        <Feature
          icon={<BellRing aria-hidden />}
          title={t("landing.alertsTitle")}
        >
          {t("landing.alertsBody")}
        </Feature>
      </section>

      <section aria-labelledby="cards" className="flex flex-col gap-3">
        <h2 id="cards" className="text-center text-lg font-semibold">
          {t("landing.everyCard")}
        </h2>
        <ul className="flex flex-wrap justify-center gap-2">
          {CARD_TYPES.map((code) => (
            <li
              key={code}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium",
                CARD_TYPE_INFO[code].badgeClass,
              )}
            >
              {cardTypeLabel(code, t.lang)}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function Feature({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rs-lift flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="text-primary">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
