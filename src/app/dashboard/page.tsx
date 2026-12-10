import {
  AlertTriangleIcon,
  CalendarOffIcon,
  FlagIcon,
  PackageIcon,
  PencilLineIcon,
  StarIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { PageFrame } from "@/components/shared/page-frame";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { requireMyApprovedShop } from "@/lib/data/shops";
import {
  currentTime,
  getShopStock,
  getUpcomingHolidays,
} from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import { isStockStale, updatedAgo } from "@/lib/utils/freshness";
import {
  describeOpenStatus,
  getOpenStatus,
  type OpenStatusTone,
} from "@/lib/utils/open-status";
import { formatDateIST, formatTime12h } from "@/lib/utils/time";
import { WEEK_DAYS } from "@/lib/validations/shop";

const TONE_CLASS: Record<OpenStatusTone, string> = {
  green: "bg-stock-available/15 text-stock-available",
  amber: "bg-stock-low/20 text-amber-800",
  red: "bg-stock-out/15 text-stock-out",
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 px-4 py-6 md:px-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-24 rounded-xl" />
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
  const status = describeOpenStatus(getOpenStatus(shop, holidays, now));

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

  const offDays = WEEK_DAYS.filter((day) => shop.weekly_off.includes(day.value))
    .map((day) => day.name)
    .join(", ");
  const nextHoliday = holidays[0];

  return (
    <PageFrame
      title={shop.shop_name}
      description={`ARD ${shop.ard_number} · ${shop.place}`}
      actions={
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ size: "lg" })}
        >
          <PencilLineIcon aria-hidden />
          Update stock
        </Link>
      }
    >
      {/* Open / closed right now (India time) */}
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <span
          className={cn(
            "w-fit rounded-full px-3 py-1 text-base font-semibold",
            TONE_CLASS[status.tone],
          )}
        >
          {status.text}
        </span>
        <p className="text-sm text-muted-foreground">
          Timings: {formatTime12h(shop.opening_time)} –{" "}
          {formatTime12h(shop.closing_time)}
          {shop.lunch_break_start && shop.lunch_break_end
            ? ` · Lunch ${formatTime12h(shop.lunch_break_start)} – ${formatTime12h(shop.lunch_break_end)}`
            : ""}
          {offDays ? ` · Weekly off: ${offDays}` : ""}
        </p>
        {nextHoliday && (
          <p className="flex items-center gap-2 text-sm">
            <CalendarOffIcon className="size-4" aria-hidden />
            Next holiday: {formatDateIST(nextHoliday.date)}
            {nextHoliday.reason ? ` (${nextHoliday.reason})` : ""}
          </p>
        )}
      </section>

      {/* Stock freshness */}
      {stale ? (
        <section
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <AlertTriangleIcon className="size-5 shrink-0" aria-hidden />
          <p className="flex-1">
            {lastUpdate
              ? `Stock not updated for more than a day (${updatedAgo(lastUpdate, now).toLowerCase()}). Customers see it as outdated.`
              : "Stock has never been saved. Customers can't see your stock yet."}
          </p>
          <Link
            href="/dashboard/stock"
            className={buttonVariants({ variant: "outline" })}
          >
            Update now
          </Link>
        </section>
      ) : (
        lastUpdate && (
          <p className="text-sm text-muted-foreground">
            Stock {updatedAgo(lastUpdate, now).toLowerCase()}.
          </p>
        )
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={<PackageIcon aria-hidden />}
          label="Out of stock"
          value={`${outCells} / ${totalCells}`}
          hint={
            unsetCells > 0
              ? `${unsetCells} not set yet`
              : "item × card combinations"
          }
        />
        <Stat
          icon={<FlagIcon aria-hidden />}
          label="Open reports"
          value={String(reports.count ?? 0)}
          hint="Wrong stock reported by customers"
        />
        <Stat
          icon={<UsersIcon aria-hidden />}
          label="Followers"
          value={String(followers.data ?? 0)}
          hint="Customers who chose your shop"
        />
        <Stat
          icon={<StarIcon aria-hidden />}
          label="Rating"
          value={averageRating === null ? "—" : averageRating.toFixed(1)}
          hint={`${ratingList.length} review${ratingList.length === 1 ? "" : "s"}`}
        />
      </section>
    </PageFrame>
  );
}

function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <span className="flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4">
        {icon}
        {label}
      </span>
      <span className="text-2xl font-bold">{value}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </div>
  );
}
