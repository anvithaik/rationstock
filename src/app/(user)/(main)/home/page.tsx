import {
  BellIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  ChevronRightIcon,
  LifeBuoyIcon,
  MegaphoneIcon,
  PackageIcon,
  ReceiptTextIcon,
  StarIcon,
  StoreIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BannerCarousel } from "@/components/customer/banner-carousel";
import { AnnouncementList } from "@/components/customer/announcement-list";
import { EnablePushPrompt } from "@/components/customer/enable-push-prompt";
import { LiveStock } from "@/components/customer/live-stock";
import { ReviewForm } from "@/components/customer/review-form";
import { OpenStatusBadge } from "@/components/shared/open-status-badge";
import { SectionTitle } from "@/components/shared/section-title";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CARD_TYPE_INFO } from "@/lib/constants";
import {
  getHomeData,
  getMyFeedback,
  requireCustomer,
} from "@/lib/data/customer";
import { currentTime, getShopStock } from "@/lib/data/stock";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import {
  describeOpenStatus,
  getOpenStatus,
  timingsText,
} from "@/lib/utils/open-status";
import { formatDateIST, formatTime12h } from "@/lib/utils/time";

export default function Page() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const { user, profile } = await requireCustomer();
  const shopId = profile.selected_shop_id;
  const cardType = profile.card_type;
  if (!shopId || !cardType) redirect("/shops/select");
  // Phase 11: the app's language (cookie), which is also saved in the profile.
  const t = await getT();
  const language = t.lang;

  const [home, stock, feedback] = await Promise.all([
    getHomeData(shopId, cardType),
    getShopStock(shopId),
    getMyFeedback(shopId, user.id),
  ]);

  // RLS hides shops that are no longer approved (Phase 6 Q4).
  if (!home.shop || home.shop.status !== "approved") {
    return <ShopUnavailable t={t} />;
  }
  const { shop } = home;
  const now = currentTime();
  const status = describeOpenStatus(getOpenStatus(shop, home.holidays, now), t);
  const card = CARD_TYPE_INFO[cardType];

  const firstName = profile.full_name?.trim().split(/\s+/)[0];

  return (
    <main className="rs-stagger flex flex-col gap-6 px-4 py-6 md:px-6">
      {/* 1 + 2. Hero: greeting, my shop, open status + today's timings */}
      <section className="rs-hero-glow relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-[#a80026] p-5 text-primary-foreground shadow-md">
        <HeroWave />
        <div className="relative flex flex-col gap-4">
          <p className="text-xl font-bold">
            {firstName
              ? t("home.hello", { name: firstName })
              : t("home.helloNoName")}
          </p>
          <div className="flex items-center gap-3">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 ring-2 ring-secondary">
              {shop.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
                <img
                  src={shop.photo_url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <StoreIcon className="size-7 text-secondary" aria-hidden />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl leading-tight font-extrabold">
                {shop.shop_name}
              </h1>
              <p className="text-sm text-white/90">
                {t("common.ard", { ard: shop.ard_number })} · {shop.place}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {/* white pill: the green/amber/red status stays readable on red */}
            <span className="w-fit rounded-full bg-white">
              <OpenStatusBadge status={status} />
            </span>
            <p className="text-sm text-white/90">
              {t("home.timings", { text: timingsText(shop, t) })}
            </p>
          </div>
        </div>
      </section>

      {/* Quick links to the existing pages */}
      <nav
        aria-label={t("nav.quickActions")}
        className="grid grid-cols-3 gap-2"
      >
        <QuickAction href="/notifications" icon={BellIcon} tone="dark">
          {t("nav.notifications")}
        </QuickAction>
        <QuickAction href="/help" icon={LifeBuoyIcon} tone="light">
          {t("home.complaintsHelp")}
        </QuickAction>
        <QuickAction href="/shops/select" icon={StoreIcon} tone="dark">
          {t("home.changeShop")}
        </QuickAction>
      </nav>

      {/* "Turn on notifications?" popup: only while they're off here */}
      <EnablePushPrompt />

      {/* 3. Banners: swipe carousel, max 5 (Phase 8) */}
      {home.banners.length > 0 && <BannerCarousel banners={home.banners} />}

      {/* Wide screens: stock on the left, the rest on the right
          (user's choice, 2026-12-12); phones: one column, same order. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {/* 4 + 5. My card's stock (live) and the other cards */}
          <section aria-labelledby="my-stock" className="flex flex-col gap-3">
            <SectionTitle icon={PackageIcon} id="my-stock">
              {t("home.stockForCard")}{" "}
              <span
                className={cn(
                  "ml-1 rounded-full px-2 py-0.5 text-sm",
                  card.badgeClass,
                )}
              >
                {card.code} ·{" "}
                {language === "ml" ? card.colourMl : card.colourEn}
              </span>
            </SectionTitle>
            <LiveStock
              shopId={shop.id}
              shopName={shop.shop_name}
              myCard={cardType}
              items={stock.items}
              initialCells={stock.cells}
              initialNow={now.toISOString()}
              initialReported={feedback.reportedStockIds}
            />
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {/* 6. Latest announcements */}
          <section className="flex flex-col gap-3">
            <SectionTitle
              icon={MegaphoneIcon}
              action={
                <Link
                  href="/notifications"
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "text-primary",
                  )}
                >
                  {t("common.seeAll")}
                  <ChevronRightIcon aria-hidden />
                </Link>
              }
            >
              {t("home.announcements")}
            </SectionTitle>
            <AnnouncementList announcements={home.announcements} />
          </section>

          {/* 7. Holidays (and special working days) in the next 7 days */}
          <section className="flex flex-col gap-3">
            <SectionTitle icon={CalendarDaysIcon}>
              {t("home.upcomingHolidays")}
            </SectionTitle>
            {home.holidays.length === 0 ? (
              <p className="rounded-2xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                {t("home.noHolidays")}
              </p>
            ) : (
              <ul className="flex flex-col gap-2 rounded-2xl border bg-card p-4 shadow-sm">
                {home.holidays.map((h) => {
                  const working =
                    h.kind === "working" && h.opening_time && h.closing_time;
                  return (
                    <li
                      key={h.id}
                      className="flex flex-wrap items-center gap-x-2 text-sm"
                    >
                      {working ? (
                        <CalendarCheckIcon
                          className="size-4 text-stock-available"
                          aria-hidden
                        />
                      ) : (
                        <CalendarOffIcon
                          className="size-4 text-stock-out"
                          aria-hidden
                        />
                      )}
                      <span className="font-medium">
                        {formatDateIST(h.date)}
                      </span>
                      {working && (
                        <span className="text-stock-available">
                          · {t("home.openSpecial")}{" "}
                          {formatTime12h(h.opening_time!)} –{" "}
                          {formatTime12h(h.closing_time!)}
                        </span>
                      )}
                      {h.reason && (
                        <span className="text-muted-foreground">
                          · {h.reason}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* 8. Entitlements for my card */}
          {home.entitlements.length > 0 && (
            <section className="flex flex-col gap-3">
              <SectionTitle icon={ReceiptTextIcon}>
                {t("home.cardGets", { code: card.code })}
              </SectionTitle>
              <ul className="divide-y rounded-2xl border bg-card shadow-sm">
                {home.entitlements.map((e) => (
                  <li key={e.id} className="flex flex-col gap-0.5 p-3">
                    <span className="font-medium">
                      {language === "ml" ? e.item?.name_ml : e.item?.name_en}
                    </span>
                    <span className="text-sm">
                      {[e.quantity_text, e.price_text]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {e.notes && (
                      <span className="text-xs text-muted-foreground">
                        {e.notes}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 9. Rate this shop */}
          <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
            <SectionTitle icon={StarIcon}>{t("home.rateShop")}</SectionTitle>
            {/* key: a new shop gets a fresh form (useForm reads its
            defaultValues only once, when the form first appears). */}
            <ReviewForm key={shop.id} existing={feedback.review} />
          </section>
        </div>
      </div>
    </main>
  );
}

/** Soft yellow curves in the hero's corner (decoration only). */
function HeroWave() {
  return (
    <svg
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      <path
        d="M180 200 C 260 150, 330 170, 400 90 V200 Z"
        fill="#ffc928"
        opacity="0.9"
        className="rs-sway"
      />
      <path
        d="M120 200 C 230 130, 320 150, 400 60"
        stroke="#ffc928"
        strokeWidth="3"
        fill="none"
        opacity="0.5"
      />
    </svg>
  );
}

/** One quick-link tile (red or yellow). */
function QuickAction({
  href,
  icon: Icon,
  tone,
  children,
}: {
  href: string;
  icon: LucideIcon;
  tone: "dark" | "light";
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rs-lift flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-xs font-semibold shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        tone === "dark"
          ? "bg-primary text-primary-foreground"
          : "bg-secondary text-secondary-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {children}
    </Link>
  );
}

function ShopUnavailable({ t }: { t: T }) {
  return (
    <main className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <StoreIcon className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-bold">{t("home.unavailableTitle")}</h1>
      <p className="max-w-sm text-muted-foreground">
        {t("home.unavailableBody")}
      </p>
      <Link href="/shops/select" className={buttonVariants({ size: "lg" })}>
        {t("home.chooseAnother")}
      </Link>
    </main>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 py-6 md:px-6">
      <Skeleton className="h-48 w-full rounded-3xl" />
      <div className="grid grid-cols-3 gap-2">
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  );
}
