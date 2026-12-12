import Link from "next/link";
import { BellRing, Mic, Store } from "lucide-react";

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
import { cn } from "@/lib/utils";

/** Public landing page (static — no login needed). */
export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-12">
      <section className="flex flex-col gap-4 text-center">
        <BrandMark className="mx-auto size-24" />
        <h1 className="text-4xl font-bold tracking-tight text-primary">
          {APP_NAME}
        </h1>
        <p className="text-xl font-medium">{APP_TAGLINE}</p>
        <p lang="ml" className="text-lg text-muted-foreground">
          {APP_TAGLINE_ML}
        </p>
        <p className="text-muted-foreground">
          See whether your ration shop is open and which stock has arrived for
          your card type — before you walk there.
        </p>
        <div className="flex justify-center">
          <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
            Get started
          </Link>
        </div>
      </section>

      <section aria-labelledby="features" className="grid gap-4 sm:grid-cols-3">
        <h2 id="features" className="sr-only">
          Features
        </h2>
        <Feature icon={<Store aria-hidden />} title="Live shop status">
          Open, lunch break, closed or holiday — at a glance.
        </Feature>
        <Feature icon={<Mic aria-hidden />} title="Voice stock updates">
          Shop owners update stock by speaking Malayalam or English.
        </Feature>
        <Feature icon={<BellRing aria-hidden />} title="Stock alerts">
          Get a notification when stock arrives at your shop.
        </Feature>
      </section>

      <section aria-labelledby="cards" className="flex flex-col gap-3">
        <h2 id="cards" className="text-center text-lg font-semibold">
          For every ration card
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
              {cardTypeLabel(code)}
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
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="text-primary">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
