import { AlertTriangleIcon, CheckCircle2Icon } from "lucide-react";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { ApproveButton, RejectButton } from "@/components/admin/shop-actions";
import { ShopDetails } from "@/components/shop/shop-details";
import { Skeleton } from "@/components/ui/skeleton";
import { shopWarnings } from "@/lib/admin/shop-warnings";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeIST } from "@/lib/utils/time";

export default function Page() {
  return (
    <AdminPage
      title="Shop approvals"
      description="Check each registration before it goes live. Oldest first."
    >
      <Suspense fallback={<ListSkeleton />}>
        <PendingShops />
      </Suspense>
    </AdminPage>
  );
}

async function PendingShops() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();

  const [pendingResult, allResult] = await Promise.all([
    supabase
      .from("shops")
      // The owner's account, via the shops.owner_id foreign key.
      .select("*, owner:profiles!shops_owner_id_fkey(email, full_name)")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    // Every shop, for the "similar ARD / same mobile" warnings.
    supabase.from("shops").select("id, shop_name, ard_number, mobile"),
  ]);

  const pending = pendingResult.data ?? [];
  const allShops = allResult.data ?? [];

  if (pending.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
        <CheckCircle2Icon className="size-10 text-primary" aria-hidden />
        <p className="font-medium">No shops waiting for approval.</p>
        <p className="text-sm text-muted-foreground">
          New registrations will appear here.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-6">
      {pending.map((shop) => {
        const warnings = shopWarnings(shop, allShops);
        return (
          <li key={shop.id} className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Submitted {formatDateTimeIST(shop.created_at)} by{" "}
              <span className="font-medium text-foreground">
                {shop.owner?.full_name ?? "Unknown"}
              </span>{" "}
              ({shop.owner?.email ?? "no email"})
            </p>

            {warnings.length > 0 && (
              <div
                role="alert"
                className="flex flex-col gap-1 rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangleIcon className="size-4" aria-hidden />
                  Check carefully
                </p>
                <ul className="ml-6 list-disc">
                  {warnings.map((warning) => (
                    <li key={`${warning.kind}-${warning.message}`}>
                      {warning.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ShopDetails shop={shop} />

            <div className="flex flex-wrap gap-3">
              <ApproveButton shopId={shop.id} shopName={shop.shop_name} />
              <RejectButton shopId={shop.id} shopName={shop.shop_name} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-5 w-72" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <div className="flex gap-3">
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-11 w-28" />
      </div>
    </div>
  );
}
