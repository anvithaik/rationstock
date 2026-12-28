import {
  AlertTriangleIcon,
  BellIcon,
  CalendarOffIcon,
  CameraIcon,
  FlagIcon,
  IdCardIcon,
  ImageIcon,
  LifeBuoyIcon,
  MicIcon,
  PackageIcon,
  PencilLineIcon,
  ReceiptTextIcon,
  StarIcon,
  StoreIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { OpenStatusBadge } from "@/components/shared/open-status-badge";
import { PushToggle } from "@/components/shared/push-toggle";
import { RollingText } from "@/components/shared/rolling-text";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import {
  currentTime,
  getShopStock,
  getUpcomingHolidays,
} from "@/lib/data/stock";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { isStockStale, timeAgo } from "@/lib/utils/freshness";
import {
  describeOpenStatus,
  getOpenStatus,
  timingsText,
} from "@/lib/utils/open-status";
import { formatDateIST } from "@/lib/utils/time";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 px-4 py-6 md:px-6">
          <Skeleton className="h-44 w-full rounded-3xl" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-24 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 md:grid-cols-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const shop = await requireMyApprovedShop();
  const t = await getT();
  const supabase = await createClient();
  const [{ items, cells }, holidays, reports, followers, ratings] =
    await Promise.all([
      getShopStock(shop.id),
      getUpcomingHolidays(shop.id),
      supabase
        .from("stock_reports")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shop.id)
        .eq("status", "open"),
      supabase.rpc("shop_follower_count", { p_shop_id: shop.id }),
      supabase
        .from("reviews")
        .select("rating")
        .eq("shop_id", shop.id)
        .eq("is_hidden", false),
    ]);

  const now = currentTime();
  const status = describeOpenStatus(getOpenStatus(shop, holidays, now), t);

  const totalCells = items.length * 4;
  const activeIds = new Set(items.map((item) => item.id));
  const outCells = cells.filter(
    (cell) => activeIds.has(cell.item_id) && cell.status === "out_of_stock",
  ).length;
  // Items added later have no row yet: they count as "not set".
  const unsetCells =
    totalCells - cells.filter((c) => activeIds.has(c.item_id)).length;

  const lastUpdate =
    cells
      .map((cell) => cell.updated_at)
      .sort()
      .at(-1) ?? null;
  const stale = isStockStale(lastUpdate, now);

  const ratingList = ratings.data ?? [];
  const averageRating =
    ratingList.length > 0
      ? ratingList.reduce((sum, r) => sum + r.rating, 0) / ratingList.length
      : null;

  const nextHoliday = holidays.find((h) => h.kind === "holiday");

  return (
    <main className="rs-stagger flex flex-col gap-6 px-4 pb-6 md:px-6 md:pt-6">
      {/* Red hero (reference design): on phones it continues the red top
          bar edge to edge and ends in a yellow curve; on laptops it is a card. */}
      <section className="rs-hero-glow relative -mx-4 overflow-hidden bg-linear-to-b from-[#c4002e] to-primary px-5 pt-5 pb-14 text-primary-foreground md:mx-0 md:rounded-3xl md:pb-12">
        <svg
          viewBox="0 0 400 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full"
          aria-hidden
        >
          <path
            d="M0 30 C 120 0, 260 60, 400 18 V60 H0 Z"
            fill="#ffc928"
            className="rs-sway"
          />
          <path
            d="M0 44 C 130 20, 270 66, 400 34 V60 H0 Z"
            className="fill-background"
          />
        </svg>
        <div className="relative flex items-center gap-4">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 ring-2 ring-secondary md:size-24">
            {shop.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
              <img
                src={shop.photo_url}
                alt={t("owner.overview.photoOf", { shop: shop.shop_name })}
                className="size-full object-cover"
              />
            ) : (
              <StoreIcon className="size-8 text-secondary" aria-hidden />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl leading-tight font-extrabold break-words">
              {shop.shop_name}
            </h1>
            <p className="text-sm text-white/90">
              {t("common.ard", { ard: shop.ard_number })} · {shop.place}
            </p>
            {/* white pill: the green/amber/red status stays readable on red */}
            <span className="mt-1 w-fit rounded-full bg-white">
              <OpenStatusBadge status={status} size="sm" />
            </span>
          </div>
        </div>
        <div className="relative mt-3 flex flex-col gap-1 text-sm text-white/90">
          <p>{t("home.timings", { text: timingsText(shop, t) })}</p>
          {nextHoliday && (
            <p className="flex items-center gap-2">
              <CalendarOffIcon className="size-4" aria-hidden />
              {t("owner.overview.nextHoliday", {
                date: formatDateIST(nextHoliday.date),
              })}
              {nextHoliday.reason ? ` (${nextHoliday.reason})` : ""}
            </p>
          )}
        </div>
      </section>

      {/* Stock freshness */}
      {stale ? (
        <section
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <AlertTriangleIcon className="size-5 shrink-0" aria-hidden />
          <p className="flex-1">
            {lastUpdate
              ? t("owner.overview.staleSince", {
                  ago: timeAgo(lastUpdate, now, t.lang),
                })
              : t("owner.overview.neverSaved")}
          </p>
          <Link
            href="/dashboard/stock"
            className={buttonVariants({ variant: "outline" })}
          >
            {t("owner.overview.updateNow")}
          </Link>
        </section>
      ) : (
        lastUpdate && (
          <p className="text-sm text-muted-foreground">
            {t("owner.overview.stockUpdated", {
              ago: timeAgo(lastUpdate, now, t.lang),
            })}
          </p>
        )
      )}

      {/* The four numbers (same real counts as before) */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={PackageIcon}
          tone="dark"
          label={t("owner.overview.outOfStock")}
          value={`${outCells} / ${totalCells}`}
          hint={
            unsetCells > 0
              ? t("owner.overview.notSetYet", { n: unsetCells })
              : t("owner.overview.combinations")
          }
        />
        <Stat
          icon={FlagIcon}
          tone="light"
          label={t("owner.overview.openReports")}
          value={String(reports.count ?? 0)}
          hint={t("owner.overview.openReportsHint")}
          href="/dashboard/feedback"
        />
        <Stat
          icon={UsersIcon}
          tone="dark"
          label={t("owner.overview.followers")}
          value={String(followers.data ?? 0)}
          hint={t("owner.overview.followersHint")}
        />
        <Stat
          icon={StarIcon}
          tone="light"
          label={t("owner.overview.rating")}
          value={averageRating === null ? "—" : averageRating.toFixed(1)}
          hint={t(
            ratingList.length === 1
              ? "owner.overview.reviewsOne"
              : "owner.overview.reviewsOther",
            { n: ratingList.length },
          )}
          href="/dashboard/feedback"
        />
      </section>

      {/* Tiles: shortcuts to the dashboard's existing pages */}
      <nav
        aria-label={t("owner.overview.shortcuts")}
        className="grid grid-cols-3 gap-3 md:grid-cols-5"
      >
        {TILES.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="rs-lift flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border bg-card p-3 text-center text-sm font-semibold shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Icon className="size-6" aria-hidden />
            </span>
            {t(label)}
          </Link>
        ))}
      </nav>

      {/* Phase 8: the daily 7 PM reminder reaches the owner by push. */}
      <PushToggle audience="owner" />
    </main>
  );
}

/**
 * Shortcut tiles (reference design: "Scan Item / Update Stock / …"), each
 * opening a page the dashboard ALREADY has — no new features.
 */
const TILES: { href: string; label: TKey; icon: LucideIcon }[] = [
  {
    href: "/dashboard/stock",
    label: "owner.overview.tileStock",
    icon: PencilLineIcon,
  },
  {
    href: "/dashboard/voice",
    label: "owner.overview.tileVoice",
    icon: MicIcon,
  },
  {
    href: "/dashboard/stock/scan",
    label: "owner.overview.tileScan",
    icon: CameraIcon,
  },
  {
    href: "/dashboard/card-stock",
    label: "owner.nav.cardStock",
    icon: IdCardIcon,
  },
  {
    href: "/dashboard/card-info",
    label: "owner.nav.cardInfo",
    icon: ReceiptTextIcon,
  },
  {
    href: "/dashboard/holidays",
    label: "owner.nav.holidays",
    icon: CalendarOffIcon,
  },
  {
    href: "/dashboard/notifications",
    label: "owner.nav.notifications",
    icon: BellIcon,
  },
  { href: "/dashboard/banners", label: "owner.nav.banners", icon: ImageIcon },
  { href: "/dashboard/help", label: "owner.nav.help", icon: LifeBuoyIcon },
  { href: "/dashboard/profile", label: "owner.nav.profile", icon: StoreIcon },
];

/** Number card with a round red or yellow icon on the left. */
function Stat({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  href,
}: {
  icon: LucideIcon;
  tone: "dark" | "light";
  label: string;
  value: string;
  hint: string;
  /** Phase 10: Open reports / Rating open the Feedback page. */
  href?: string;
}) {
  const box = "flex items-start gap-3 rounded-2xl border bg-card p-4 shadow-sm";
  const body = (
    <>
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          tone === "dark"
            ? "bg-primary text-primary-foreground"
            : "bg-secondary text-secondary-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-muted-foreground">{label}</span>
        <RollingText text={value} className="text-2xl font-bold" />
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
    </>
  );
  return href ? (
    <Link
      href={href}
      className={cn(
        box,
        "rs-lift outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
