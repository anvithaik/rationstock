import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { countOpenAppeals } from "@/lib/data/appeals";
import {
  CARD_TYPE_INFO,
  CARD_TYPES,
  SHOP_STATUSES,
  type ShopStatus,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** Simple counts now; charts and report counts come in Phase 10. */
export default function Page() {
  return (
    <AdminPage title="Overview" description="RationStock at a glance.">
      <Suspense fallback={<CountsSkeleton />}>
        <Counts />
      </Suspense>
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
  await requireRole(["super_admin"]);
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

  return (
    <div className="flex flex-col gap-6">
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
        <h2 className="text-lg font-semibold">Shops</h2>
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
        <h2 className="text-lg font-semibold">Users</h2>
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

function StatCard({
  label,
  value,
  badgeClass,
}: {
  label: string;
  value: number;
  badgeClass?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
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
    </div>
  );
}

function CountsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}
