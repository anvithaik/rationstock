import { CalendarCheckIcon, CalendarOffIcon, StoreIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BannerCarousel } from "@/components/customer/banner-carousel";
import { AnnouncementList } from "@/components/customer/announcement-list";
import { EnablePushPrompt } from "@/components/customer/enable-push-prompt";
import { HelpContacts } from "@/components/customer/help-contacts";
import { LiveStock } from "@/components/customer/live-stock";
import { ReviewForm } from "@/components/customer/review-form";
import { OpenStatusBadge } from "@/components/shared/open-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CARD_TYPE_INFO } from "@/lib/constants";
import {
  getHomeData,
  getMyFeedback,
  requireCustomer,
} from "@/lib/data/customer";
import { currentTime, getShopStock } from "@/lib/data/stock";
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
  const language = profile.preferred_language === "ml" ? "ml" : "en";

  const [home, stock, feedback] = await Promise.all([
    getHomeData(shopId, cardType),
    getShopStock(shopId),
    getMyFeedback(shopId, user.id),
  ]);

  // RLS hides shops that are no longer approved (Phase 6 Q4).
  if (!home.shop || home.shop.status !== "approved") {
    return <ShopUnavailable />;
  }
  const { shop } = home;
  const now = currentTime();
  const status = describeOpenStatus(getOpenStatus(shop, home.holidays, now));
  const card = CARD_TYPE_INFO[cardType];

  return (
    <main className="flex flex-col gap-6 px-4 py-6">
      {/* 1. Header */}
      <section className="flex items-center gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
          {shop.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
            <img
              src={shop.photo_url}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <StoreIcon className="size-6 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold">{shop.shop_name}</h1>
          <p className="text-sm text-muted-foreground">
            ARD {shop.ard_number} · {shop.place}
          </p>
        </div>
      </section>

      {/* 2. Open status + today's timings */}
      <section className="flex flex-col gap-2">
        <OpenStatusBadge status={status} />
        <p className="text-sm text-muted-foreground">
          Timings: {timingsText(shop)}
        </p>
      </section>

      {/* "Turn on notifications?" popup: only while they're off here */}
      <EnablePushPrompt />

      {/* 3. Banners: swipe carousel, max 5 (Phase 8) */}
      {home.banners.length > 0 && <BannerCarousel banners={home.banners} />}

      {/* 4 + 5. My card's stock (live) and the other cards */}
      <section aria-labelledby="my-stock" className="flex flex-col gap-3">
        <h2 id="my-stock" className="text-lg font-semibold">
          Stock for your card{" "}
          <span
            className={cn(
              "ml-1 rounded-full px-2 py-0.5 text-sm",
              card.badgeClass,
            )}
          >
            {card.code} · {card.colourEn}
          </span>
        </h2>
        <LiveStock
          shopId={shop.id}
          myCard={cardType}
          language={language}
          items={stock.items}
          initialCells={stock.cells}
          initialNow={now.toISOString()}
          initialReported={feedback.reportedStockIds}
        />
      </section>

      {/* 6. Latest announcements */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Announcements</h2>
          <Link
            href="/notifications"
            className={buttonVariants({ variant: "ghost" })}
          >
            See all
          </Link>
        </div>
        <AnnouncementList announcements={home.announcements} />
      </section>

      {/* 7. Holidays (and special working days) in the next 7 days */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Upcoming holidays</h2>
        {home.holidays.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No holidays in the next 7 days.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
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
                  <span className="font-medium">{formatDateIST(h.date)}</span>
                  {working && (
                    <span className="text-stock-available">
                      · Open (special working day){" "}
                      {formatTime12h(h.opening_time!)} –{" "}
                      {formatTime12h(h.closing_time!)}
                    </span>
                  )}
                  {h.reason && (
                    <span className="text-muted-foreground">· {h.reason}</span>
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
          <h2 className="text-lg font-semibold">
            What your {card.code} card gets
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {home.entitlements.map((e) => (
              <li key={e.id} className="flex flex-col gap-0.5 p-3">
                <span className="font-medium">
                  {language === "ml" ? e.item?.name_ml : e.item?.name_en}
                </span>
                <span className="text-sm">
                  {[e.quantity_text, e.price_text].filter(Boolean).join(" · ")}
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

      {/* 8b. Complaints & help (board Step 3) */}
      <HelpContacts shop={shop} language={language} />

      {/* 9. Rate this shop */}
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <h2 className="text-lg font-semibold">Rate this shop</h2>
        {/* key: a new shop gets a fresh form (useForm reads its
            defaultValues only once, when the form first appears). */}
        <ReviewForm key={shop.id} existing={feedback.review} />
      </section>
    </main>
  );
}

function ShopUnavailable() {
  return (
    <main className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <StoreIcon className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-bold">
        This shop is not available right now
      </h1>
      <p className="max-w-sm text-muted-foreground">
        Your selected ration shop can&apos;t be shown at the moment. Please
        choose another shop.
      </p>
      <Link href="/shops/select" className={buttonVariants({ size: "lg" })}>
        Choose another shop
      </Link>
    </main>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <Skeleton className="h-14 w-72" />
      <Skeleton className="h-8 w-56 rounded-full" />
      <Skeleton className="h-72 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
