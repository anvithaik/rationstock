import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import {
  ReactivateButton,
  SuspendButton,
} from "@/components/admin/shop-actions";
import { ShopStatusBadge } from "@/components/shared/shop-status-badge";
import { ShopDetails } from "@/components/shop/shop-details";
import { StockStatusChip } from "@/components/stock/stock-status-chip";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { CARD_TYPES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeIST } from "@/lib/utils/time";
import { shopIdSchema } from "@/lib/validations/admin";

export default function Page({ params }: PageProps<"/admin/shops/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 px-4 py-6 md:px-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      }
    >
      <ShopPage params={params} />
    </Suspense>
  );
}

async function ShopPage({
  params,
}: {
  params: PageProps<"/admin/shops/[id]">["params"];
}) {
  await requireRole(["super_admin"]);
  const { id } = await params;
  if (!shopIdSchema.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: shop }, { data: stock }] = await Promise.all([
    supabase
      .from("shops")
      .select("*, owner:profiles!shops_owner_id_fkey(email, full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("stock")
      .select(
        "card_type, quantity, unit, status, expected_date, updated_at, item:items(id, name_en, name_ml, sort_order)",
      )
      .eq("shop_id", id),
  ]);
  if (!shop) notFound();

  // Pivot: one row per item, one column per card type.
  type StockCell = NonNullable<typeof stock>[number];
  const byItem = new Map<
    string,
    { name: string; sort: number; cells: Map<string, StockCell> }
  >();
  for (const row of stock ?? []) {
    if (!row.item) continue;
    const entry = byItem.get(row.item.id) ?? {
      name: `${row.item.name_en} · ${row.item.name_ml}`,
      sort: row.item.sort_order,
      cells: new Map<string, StockCell>(),
    };
    entry.cells.set(row.card_type, row);
    byItem.set(row.item.id, entry);
  }
  const items = [...byItem.values()].sort((a, b) => a.sort - b.sort);
  const lastUpdate = (stock ?? [])
    .map((row) => row.updated_at)
    .sort()
    .at(-1);

  return (
    <AdminPage
      title={shop.shop_name}
      description={`Owner account: ${shop.owner?.full_name ?? "Unknown"} (${shop.owner?.email ?? "no email"})`}
      actions={
        <Link
          href="/admin/shops"
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowLeftIcon aria-hidden />
          All shops
        </Link>
      }
    >
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">Status</span>
          <ShopStatusBadge status={shop.status} />
        </div>
        {shop.status === "suspended" && shop.suspension_reason && (
          <p className="text-sm">
            <span className="text-muted-foreground">Suspension reason: </span>
            {shop.suspension_reason}
          </p>
        )}
        {shop.status === "rejected" && shop.rejection_reason && (
          <p className="text-sm">
            <span className="text-muted-foreground">Rejection reason: </span>
            {shop.rejection_reason}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {shop.status === "approved" && (
            <SuspendButton shopId={shop.id} shopName={shop.shop_name} />
          )}
          {shop.status === "suspended" && (
            <ReactivateButton shopId={shop.id} shopName={shop.shop_name} />
          )}
          {shop.status === "pending" && (
            <Link href="/admin/approvals" className={buttonVariants()}>
              Review in approvals
            </Link>
          )}
        </div>
      </section>

      <ShopDetails shop={shop} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Stock</h2>
          <p className="text-sm text-muted-foreground">
            Last update: {lastUpdate ? formatDateTimeIST(lastUpdate) : "—"}
          </p>
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No stock yet. Stock rows are created when the shop is approved.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  {CARD_TYPES.map((code) => (
                    <TableHead key={code}>{code}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.name}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    {CARD_TYPES.map((code) => {
                      const cell = item.cells.get(code);
                      return (
                        <TableCell key={code}>
                          {cell ? (
                            <div className="flex flex-col gap-1">
                              <span>
                                {cell.quantity ?? "—"} {cell.unit ?? ""}
                              </span>
                              <StockStatusChip
                                status={cell.status}
                                expectedDate={cell.expected_date}
                              />
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </AdminPage>
  );
}
