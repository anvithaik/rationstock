import { ClockAlertIcon, FlagIcon, SearchIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { CloseReportButtons } from "@/components/admin/report-actions";
import { NativeSelect } from "@/components/shared/native-select";
import { ReportStatusBadge } from "@/components/shared/report-status-badge";
import { SectionTitle } from "@/components/shared/section-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { isKeralaDistrict, KERALA_DISTRICTS } from "@/lib/constants";
import { currentTime } from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import { firstParam } from "@/lib/utils";
import { isShopStale, STALE_SHOP_HOURS } from "@/lib/utils/analytics";
import { updatedAgo } from "@/lib/utils/freshness";
import { formatDateTimeIST } from "@/lib/utils/time";
import {
  parseReportStatusFilter,
  REPORT_STATUS_FILTERS,
  type ReportStatusFilter,
} from "@/lib/validations/report";

export default function Page({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <AdminPage
      title="Reports"
      description="Wrong stock reported by customers, and shops that stopped updating."
    >
      <Suspense fallback={<ListSkeleton />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const STATUS_LABELS: Record<ReportStatusFilter, string> = {
  open: "Open",
  resolved: "Resolved",
  dismissed: "Dismissed",
  all: "All statuses",
};

/** Newest 100 per view: enough for one screen; filters narrow it down. */
const LIMIT = 100;

async function Reports({
  searchParams,
}: {
  searchParams: PageProps<"/admin/reports">["searchParams"];
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const status = parseReportStatusFilter(firstParam(params.status));
  const rawDistrict = firstParam(params.district);
  const district = isKeralaDistrict(rawDistrict) ? rawDistrict : null;

  const supabase = await createClient();

  // shops!inner: only reports whose shop matches the district filter.
  let reportQuery = supabase
    .from("stock_reports")
    .select(
      "id, reason, status, admin_note, created_at, resolved_at, shop:shops!inner(id, shop_name, ard_number, place, district), stock(card_type, item:items(name_en, name_ml)), reporter:profiles!stock_reports_user_id_fkey(full_name)",
    )
    // Open: oldest first (answer people in order). Others: newest first.
    .order("created_at", { ascending: status === "open" })
    .limit(LIMIT);
  if (status !== "all") reportQuery = reportQuery.eq("status", status);
  if (district) reportQuery = reportQuery.eq("shop.district", district);

  let shopQuery = supabase
    .from("shops")
    .select("id, shop_name, ard_number, place, district, owner_name, mobile")
    .eq("status", "approved");
  if (district) shopQuery = shopQuery.eq("district", district);

  const [reportResult, shopResult, updateResult] = await Promise.all([
    reportQuery,
    shopQuery,
    // Phase 4 function: the latest stock change of every shop (GROUP BY).
    supabase.rpc("shop_last_stock_updates"),
  ]);

  const reports = reportResult.data ?? [];
  const lastUpdate = new Map(
    (updateResult.data ?? []).map((u) => [u.shop_id, u.last_stock_update]),
  );
  const now = currentTime();
  const staleShops = (shopResult.data ?? [])
    .map((shop) => ({ ...shop, lastUpdate: lastUpdate.get(shop.id) ?? null }))
    .filter((shop) => isShopStale(shop.lastUpdate, now))
    // Never updated first, then the longest silence first.
    .sort((a, b) => (a.lastUpdate ?? "").localeCompare(b.lastUpdate ?? ""));

  return (
    <div className="flex flex-col gap-8">
      {/* A plain GET form: filters live in the URL, so they can be shared. */}
      <Form
        action="/admin/reports"
        className="grid gap-3 sm:grid-cols-[12rem_14rem_auto] sm:justify-start"
      >
        <NativeSelect name="status" defaultValue={status} aria-label="Status">
          {REPORT_STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          name="district"
          defaultValue={district ?? ""}
          aria-label="District"
        >
          <option value="">All districts</option>
          {KERALA_DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit">
          <SearchIcon aria-hidden />
          Filter
        </Button>
      </Form>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={FlagIcon}>
          Wrong-stock reports ({reports.length}
          {reports.length === LIMIT ? "+" : ""})
        </SectionTitle>
        {reports.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No{" "}
            {status === "all" ? "" : `${STATUS_LABELS[status].toLowerCase()} `}
            reports{district ? ` in ${district}` : ""}.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {reports.map((report) => (
              <li
                key={report.id}
                className="flex flex-col gap-3 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={`/admin/shops/${report.shop.id}`}
                      className="font-semibold underline-offset-4 hover:underline"
                    >
                      {report.shop.shop_name}
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      ARD {report.shop.ard_number} · {report.shop.place},{" "}
                      {report.shop.district}
                    </span>
                  </div>
                  <ReportStatusBadge status={report.status} />
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">
                    {report.stock?.item
                      ? `${report.stock.item.name_en} · ${report.stock.card_type} card`
                      : "Item no longer listed"}{" "}
                    · {report.reporter?.full_name ?? "A customer"} ·{" "}
                    {formatDateTimeIST(report.created_at)}
                  </span>
                  <p className="break-words whitespace-pre-line">
                    {report.reason}
                  </p>
                </div>

                {report.admin_note && (
                  <div className="rounded-lg bg-muted p-3 text-sm">
                    <p className="font-medium">
                      Admin note
                      {report.resolved_at &&
                        ` · ${formatDateTimeIST(report.resolved_at)}`}
                    </p>
                    <p className="break-words whitespace-pre-line">
                      {report.admin_note}
                    </p>
                  </div>
                )}
                {report.status === "resolved" && !report.admin_note && (
                  <p className="text-sm text-muted-foreground">
                    Marked resolved by the shop owner
                    {report.resolved_at &&
                      ` · ${formatDateTimeIST(report.resolved_at)}`}
                    .
                  </p>
                )}

                {report.status === "open" && (
                  <CloseReportButtons
                    reportId={report.id}
                    shopName={report.shop.shop_name}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle icon={ClockAlertIcon}>
          Stale shops ({staleShops.length})
        </SectionTitle>
        <p className="text-sm text-muted-foreground">
          Approved shops that have not updated any stock for more than{" "}
          {STALE_SHOP_HOURS} hours{district ? ` in ${district}` : ""}.
        </p>
        {staleShops.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            Every approved shop updated its stock in the last {STALE_SHOP_HOURS}{" "}
            hours.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {staleShops.map((shop) => (
              <li
                key={shop.id}
                className="flex flex-col gap-1 rounded-xl border bg-card p-4"
              >
                <Link
                  href={`/admin/shops/${shop.id}`}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  {shop.shop_name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  ARD {shop.ard_number} · {shop.place}, {shop.district}
                </span>
                <span className="text-sm text-muted-foreground">
                  {shop.owner_name} ·{" "}
                  <a
                    href={`tel:${shop.mobile}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {shop.mobile}
                  </a>
                </span>
                <span className="text-sm font-medium text-amber-800">
                  {shop.lastUpdate
                    ? updatedAgo(shop.lastUpdate, now)
                    : "Never updated stock"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-10 w-full max-w-xl rounded-lg" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}
