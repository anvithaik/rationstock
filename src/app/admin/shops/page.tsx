import { SearchIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { NativeSelect } from "@/components/shared/native-select";
import { ShopStatusBadge } from "@/components/shared/shop-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  isKeralaDistrict,
  KERALA_DISTRICTS,
  SHOP_STATUSES,
  type ShopStatus,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { firstParam } from "@/lib/utils";
import { formatDateTimeIST } from "@/lib/utils/time";
import { sanitizeSearch } from "@/lib/validations/admin";

export default function Page({ searchParams }: PageProps<"/admin/shops">) {
  return (
    <AdminPage
      title="Shop list"
      description="All registered shops. Open a shop to see its stock or suspend it."
    >
      <Suspense fallback={<TableSkeleton />}>
        <ShopList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function isShopStatus(value: string): value is ShopStatus {
  return (SHOP_STATUSES as readonly string[]).includes(value);
}

async function ShopList({
  searchParams,
}: {
  searchParams: PageProps<"/admin/shops">["searchParams"];
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const q = sanitizeSearch(firstParam(params.q));
  const district = firstParam(params.district);
  const status = firstParam(params.status);

  const supabase = await createClient();
  let query = supabase
    .from("shops")
    .select("id, shop_name, ard_number, place, district, status")
    .order("shop_name")
    .limit(200);
  if (q) {
    query = query.or(
      `shop_name.ilike.%${q}%,ard_number.ilike.%${q}%,place.ilike.%${q}%`,
    );
  }
  if (isKeralaDistrict(district)) query = query.eq("district", district);
  if (isShopStatus(status)) query = query.eq("status", status);

  const [{ data: shops }, { data: updates }] = await Promise.all([
    query,
    supabase.rpc("shop_last_stock_updates"),
  ]);
  const lastUpdate = new Map(
    (updates ?? []).map((u) => [u.shop_id, u.last_stock_update]),
  );

  return (
    <div className="flex flex-col gap-4">
      {/* A plain GET form: filters live in the URL, so they can be shared. */}
      <Form
        action="/admin/shops"
        className="grid gap-3 sm:grid-cols-[1fr_12rem_10rem_auto]"
      >
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search name, ARD or place"
          aria-label="Search shops"
        />
        <NativeSelect
          name="district"
          defaultValue={isKeralaDistrict(district) ? district : ""}
          aria-label="District"
        >
          <option value="">All districts</option>
          {KERALA_DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          name="status"
          defaultValue={isShopStatus(status) ? status : ""}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {SHOP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s[0]?.toUpperCase() + s.slice(1)}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit">
          <SearchIcon aria-hidden />
          Search
        </Button>
      </Form>

      {!shops || shops.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No shops match these filters.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Shop</TableHead>
                <TableHead>ARD</TableHead>
                <TableHead>Place</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last stock update</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shops.map((shop) => {
                const updated = lastUpdate.get(shop.id);
                return (
                  <TableRow key={shop.id}>
                    <TableCell>
                      <Link
                        href={`/admin/shops/${shop.id}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {shop.shop_name}
                      </Link>
                    </TableCell>
                    <TableCell>{shop.ard_number}</TableCell>
                    <TableCell>
                      {shop.place}, {shop.district}
                    </TableCell>
                    <TableCell>
                      <ShopStatusBadge status={shop.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {updated ? formatDateTimeIST(updated) : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        Showing {shops?.length ?? 0} shop{shops?.length === 1 ? "" : "s"}.
      </p>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-11 w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}
