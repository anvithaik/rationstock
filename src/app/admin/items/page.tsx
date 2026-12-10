import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { EntitlementsEditor } from "@/components/admin/entitlements-editor";
import { ItemFormDialog } from "@/components/admin/item-form-dialog";
import { Badge } from "@/components/ui/badge";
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
import { isItemUnit } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <AdminPage
      title="Items & entitlements"
      description="Ration items shops can stock, and what each card type is entitled to."
    >
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <ItemsAndEntitlements />
      </Suspense>
    </AdminPage>
  );
}

async function ItemsAndEntitlements() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const [{ data: items }, { data: entitlements }] = await Promise.all([
    supabase
      .from("items")
      .select(
        "id, name_en, name_ml, default_unit, keywords, is_active, sort_order",
      )
      .order("sort_order")
      .order("name_en"),
    supabase
      .from("entitlements")
      .select("card_type, item_id, quantity_text, price_text, notes"),
  ]);
  const allItems = items ?? [];

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Items</h2>
          <ItemFormDialog />
        </div>
        <p className="text-sm text-muted-foreground">
          Items are never deleted. Turn &quot;Active&quot; off to hide one.
        </p>
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Order</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Voice keywords</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-14">
                  <span className="sr-only">Edit</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="tabular-nums">
                    {item.sort_order}
                  </TableCell>
                  <TableCell className="font-medium">
                    {item.name_en}
                    <span className="block text-sm text-muted-foreground">
                      {item.name_ml}
                    </span>
                  </TableCell>
                  <TableCell>{item.default_unit}</TableCell>
                  <TableCell className="max-w-64 truncate text-sm text-muted-foreground">
                    {item.keywords.join(", ") || "—"}
                  </TableCell>
                  <TableCell>
                    {item.is_active ? (
                      <Badge className="bg-green-100 text-green-900">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline">Hidden</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <ItemFormDialog
                      item={{
                        id: item.id,
                        nameEn: item.name_en,
                        nameMl: item.name_ml,
                        defaultUnit: isItemUnit(item.default_unit)
                          ? item.default_unit
                          : "kg",
                        keywords: item.keywords.join(", "),
                        sortOrder: String(item.sort_order),
                        isActive: item.is_active,
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Entitlements</h2>
        <EntitlementsEditor
          items={allItems
            .filter((item) => item.is_active)
            .map((item) => ({
              id: item.id,
              nameEn: item.name_en,
              nameMl: item.name_ml,
            }))}
          saved={entitlements ?? []}
        />
      </section>
    </div>
  );
}
