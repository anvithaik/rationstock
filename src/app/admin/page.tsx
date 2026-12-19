import {
  ChartColumnIcon,
  ClipboardCheckIcon,
  FlagIcon,
  MessageSquareWarningIcon,
  StoreIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import {
  ShopsByDistrictChart,
  WeeklySignupsChart,
} from "@/components/admin/overview-charts";
import { SectionTitle } from "@/components/shared/section-title";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { countOpenAppeals } from "@/lib/data/appeals";
import { countOpenReports } from "@/lib/data/reports";
import {
  CARD_TYPE_INFO,
  CARD_TYPES,
  SHOP_STATUSES,
  type ShopStatus,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { successRate } from "@/lib/utils/analytics";

/**
 * Super Admin overview (redesign 2026-12-12, red/yellow theme). Every number is a
 * live count from the database; nothing is sample data.
 * Phase 10 adds open reports, the voice parser success rate and two charts
 * (counted in the database by admin_weekly_signups / admin_shops_by_district).
 */
export default function Page() {
  return (
    <AdminPage title="Admin Panel" description="RationStock at a glance.">
      <div className="flex flex-col gap-6">
        <Suspense fallback={<CountsSkeleton />}>
          <Counts />
        </Suspense>
        {/* Separate boundary: the counts above don't wait for the charts. */}
        <Suspense fallback={<AnalyticsSkeleton />}>
          <Analytics />
        </Suspense>
      </div>
    </AdminPage>
  );
}

const STATUS_LABELS: Record<ShopStatus, string> = {
  pending: "Waiting for approval",
  approved: "Approved shops",
  rejected: "Rejected",
  suspended: "Suspended",
};

async function Counts() {
  const me = await requireRole(["super_admin"]);
  const supabase = await createClient();

  // head: true = only count the rows, don't download them.
  const shopCount = (status: ShopStatus) =>
    supabase
      .from("shops")
      .select("*", { count: "exact", head: true })
      .eq("status", status);
  const cardCount = (cardType: (typeof CARD_TYPES)[number]) =>
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "user")
      .eq("card_type", cardType);

  const [shopResults, userResult, cardResults, openAppeals] = await Promise.all(
    [
      Promise.all(SHOP_STATUSES.map(shopCount)),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      Promise.all(CARD_TYPES.map(cardCount)),
      countOpenAppeals(),
    ],
  );

  const shops = SHOP_STATUSES.map((status, i) => ({
    status,
    count: shopResults[i]?.count ?? 0,
  }));
  const pending = shops.find((s) => s.status === "pending")?.count ?? 0;
  const approved = shops.find((s) => s.status === "approved")?.count ?? 0;
  const firstName = me.fullName?.trim().split(/\s+/)[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-[#a80026] p-5 text-primary-foreground shadow-md">
        <svg
          viewBox="0 0 400 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden
        >
          <path
            d="M220 120 C 290 90, 340 100, 400 40 V120 Z"
            fill="#ffc928"
            opacity="0.9"
          />
        </svg>
        <div className="relative flex flex-col gap-1">
          <p className="text-xl font-bold">
            {firstName ? `Welcome back, ${firstName}!` : "Welcome back!"}
          </p>
          <p className="text-sm text-white/85">
            Approve shops, manage items and keep RationStock running.
          </p>
        </div>
      </section>

      {/* The four key numbers, each opening its page */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HighlightCard
          href="/admin/shops"
          icon={StoreIcon}
          label="Approved shops"
          value={approved}
          tone="dark"
        />
        <HighlightCard
          href="/admin/users"
          icon={UsersIcon}
          label="All accounts"
          value={userResult.count ?? 0}
          tone="light"
        />
        <HighlightCard
          href="/admin/approvals"
          icon={ClipboardCheckIcon}
          label="Pending approvals"
          value={pending}
          tone="dark"
        />
        <HighlightCard
          href="/admin/appeals"
          icon={MessageSquareWarningIcon}
          label="Open appeals"
          value={openAppeals}
          tone="light"
        />
      </div>
      {pending > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-medium">
            {pending} shop{pending === 1 ? "" : "s"} waiting for approval.
          </p>
          <Link href="/admin/approvals" className={buttonVariants()}>
            Review now
          </Link>
        </div>
      )}

      {openAppeals > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
          <p className="font-medium">
            {openAppeals} suspended shop{openAppeals === 1 ? "" : "s"} asked for
            a review.
          </p>
          <Link href="/admin/appeals" className={buttonVariants()}>
            See appeals
          </Link>
        </div>
      )}

      <section className="flex flex-col gap-3">
        <SectionTitle icon={StoreIcon}>Shops by status</SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {shops.map(({ status, count }) => (
            <StatCard
              key={status}
              label={STATUS_LABELS[status]}
              value={count}
            />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={UsersIcon}>Card holders by card type</SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="All accounts" value={userResult.count ?? 0} />
          {CARD_TYPES.map((code, i) => (
            <StatCard
              key={code}
              label={`${code} · ${CARD_TYPE_INFO[code].colourEn}`}
              value={cardResults[i]?.count ?? 0}
              badgeClass={CARD_TYPE_INFO[code].badgeClass}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

/** Big dark or light number card (reference design) that opens its page. */
function HighlightCard({
  href,
  icon: Icon,
  label,
  value,
  tone,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: number;
  tone: "dark" | "light";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col items-center gap-1 rounded-2xl p-4 text-center shadow-md transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50",
        tone === "dark"
          ? "bg-linear-to-br from-primary to-[#a80026] text-primary-foreground"
          : "bg-linear-to-br from-secondary to-[#f5b400] text-secondary-foreground",
      )}
    >
      <Icon className="size-7" aria-hidden />
      <span className="text-sm font-semibold">{label}</span>
      <span className="text-3xl font-extrabold tabular-nums">{value}</span>
    </Link>
  );
}

function StatCard({
  label,
  value,
  badgeClass,
  hint,
  href,
}: {
  label: string;
  value: number | string;
  badgeClass?: string;
  hint?: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        {badgeClass && (
          <span
            className={cn("size-3 shrink-0 rounded-full", badgeClass)}
            aria-hidden
          />
        )}
        {label}
      </span>
      <span className="text-3xl font-bold tabular-nums">{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </>
  );
  const box = "flex flex-col gap-1 rounded-2xl border bg-card p-4 shadow-sm";
  return href ? (
    <Link
      href={href}
      className={cn(
        box,
        "transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/**
 * Phase 10: open reports, voice parser success rate (decision: confirmed ÷
 * total, per parser) and the two charts. Counts use head: true (no rows
 * downloaded); the charts come from GROUP BY functions in the database.
 */
async function Analytics() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();

  const voiceCount = (parser: "rules" | "ai", confirmedOnly: boolean) => {
    let query = supabase
      .from("voice_logs")
      .select("*", { count: "exact", head: true })
      .eq("parser", parser);
    if (confirmedOnly) query = query.eq("confirmed", true);
    return query;
  };

  const [openReports, weekly, districts, rulesAll, rulesOk, aiAll, aiOk] =
    await Promise.all([
      countOpenReports(),
      supabase.rpc("admin_weekly_signups", { p_weeks: 12 }),
      supabase.rpc("admin_shops_by_district"),
      voiceCount("rules", false),
      voiceCount("rules", true),
      voiceCount("ai", false),
      voiceCount("ai", true),
    ]);

  const parsers = [
    {
      label: "Voice · rule parser",
      ok: rulesOk.count ?? 0,
      total: rulesAll.count ?? 0,
    },
    {
      label: "Voice · AI parser",
      ok: aiOk.count ?? 0,
      total: aiAll.count ?? 0,
    },
  ];

  return (
    <>
      <section className="flex flex-col gap-3">
        <SectionTitle icon={FlagIcon}>Reports & voice assistant</SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            label="Open reports"
            value={openReports}
            hint="Wrong stock reported by customers"
            href="/admin/reports"
          />
          {parsers.map(({ label, ok, total }) => {
            const rate = successRate(ok, total);
            return (
              <StatCard
                key={label}
                label={label}
                value={rate === null ? "—" : `${rate}%`}
                hint={
                  total === 0
                    ? "Not used yet"
                    : `${ok} of ${total} confirmed and saved`
                }
              />
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={ChartColumnIcon}>Growth</SectionTitle>
        {weekly.error || districts.error ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            Charts could not load. Refresh the page.
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            <WeeklySignupsChart data={weekly.data ?? []} />
            <ShopsByDistrictChart data={districts.data ?? []} />
          </div>
        )}
      </section>
    </>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

function CountsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Skeleton className="col-span-2 h-24 w-full rounded-3xl lg:col-span-4" />
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-2xl" />
      ))}
    </div>
  );
}
