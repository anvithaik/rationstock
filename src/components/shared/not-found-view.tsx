"use client";

import { HomeIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";

import { useT } from "@/components/i18n/language-provider";
import { BrandLogo } from "@/components/shared/brand-logo";
import { buttonVariants } from "@/components/ui/button";

/**
 * The 404 page (Phase 11C decision). "Go to home" leads to "/" by default:
 * the routing there sends each person to their own home (customer, shop
 * owner or admin) and visitors to the landing page.
 */
export function NotFoundView({
  homeHref = "/",
  showLogo = true,
}: {
  homeHref?: string;
  /** Off inside a section that already has a header with the logo. */
  showLogo?: boolean;
}) {
  const t = useT();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      {showLogo && <BrandLogo className="mb-4" />}
      <span className="flex size-16 items-center justify-center rounded-full bg-secondary/40 text-foreground">
        <SearchXIcon className="size-8" aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="text-2xl font-bold">{t("errors.notFoundTitle")}</h1>
        <p className="text-muted-foreground">{t("errors.notFoundBody")}</p>
      </div>
      <Link href={homeHref} className={buttonVariants({ size: "lg" })}>
        <HomeIcon aria-hidden />
        {t("errors.goHome")}
      </Link>
    </main>
  );
}
