import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import {
  CloseAppealButton,
  ReactivateButton,
} from "@/components/admin/shop-actions";
import { ShopStatusBadge } from "@/components/shared/shop-status-badge";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeIST } from "@/lib/utils/time";

export default function Page() {
  return (
    <AdminPage
      title="Appeals"
      description="Suspended shop owners asking you to check their shop again."
    >
      <Suspense fallback={<ListSkeleton />}>
        <Appeals />
      </Suspense>
    </AdminPage>
  );
}

const SELECT =
  "id, message, status, admin_reply, created_at, closed_at, shop:shops(id, shop_name, ard_number, place, district, owner_name, mobile, status, suspension_reason)";

async function Appeals() {
  await requireRole(["super_admin"]);
  const supabase = await createClient();
  const [open, closed] = await Promise.all([
    supabase
      .from("shop_appeals")
      .select(SELECT)
      .eq("status", "open")
      .order("created_at"), // oldest first: answer people in order
    supabase
      .from("shop_appeals")
      .select(SELECT)
      .eq("status", "closed")
      .order("closed_at", { ascending: false })
      .limit(20),
  ]);
  const openList = open.data ?? [];
  const closedList = closed.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Open ({openList.length})</h2>
        {openList.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No open requests.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {openList.map((appeal) => (
              <AppealCard key={appeal.id} appeal={appeal} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Recently closed</h2>
        {closedList.length === 0 ? (
          <p className="text-muted-foreground">Nothing closed yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {closedList.map((appeal) => (
              <AppealCard key={appeal.id} appeal={appeal} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type Appeal = {
  id: string;
  message: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
  closed_at: string | null;
  shop: {
    id: string;
    shop_name: string;
    ard_number: string;
    place: string;
    district: string;
    owner_name: string;
    mobile: string;
    status: "pending" | "approved" | "rejected" | "suspended";
    suspension_reason: string | null;
  } | null;
};

function AppealCard({ appeal }: { appeal: Appeal }) {
  const { shop } = appeal;
  const isOpen = appeal.status === "open";

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          {shop ? (
            <Link
              href={`/admin/shops/${shop.id}`}
              className="font-semibold underline-offset-4 hover:underline"
            >
              {shop.shop_name}
            </Link>
          ) : (
            <span className="font-semibold">Deleted shop</span>
          )}
          {shop && (
            <span className="text-sm text-muted-foreground">
              ARD {shop.ard_number} · {shop.place}, {shop.district} ·{" "}
              {shop.owner_name} ({shop.mobile})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {shop && <ShopStatusBadge status={shop.status} />}
          {isOpen ? (
            <Badge variant="secondary">Open</Badge>
          ) : (
            <Badge variant="outline">Closed</Badge>
          )}
        </div>
      </div>

      {isOpen && shop?.suspension_reason && (
        <p className="text-sm">
          <span className="font-medium">Suspended for:</span>{" "}
          {shop.suspension_reason}
        </p>
      )}

      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">
          Owner wrote · {formatDateTimeIST(appeal.created_at)}
        </span>
        <p className="break-words whitespace-pre-line">{appeal.message}</p>
      </div>

      {appeal.admin_reply && (
        <div className="rounded-lg bg-muted p-3 text-sm">
          <p className="font-medium">
            Your reply
            {appeal.closed_at && ` · ${formatDateTimeIST(appeal.closed_at)}`}
          </p>
          <p className="break-words whitespace-pre-line">
            {appeal.admin_reply}
          </p>
        </div>
      )}

      {isOpen && shop && (
        <div className="flex flex-wrap gap-2">
          {shop.status === "suspended" && (
            <ReactivateButton shopId={shop.id} shopName={shop.shop_name} />
          )}
          <CloseAppealButton appealId={appeal.id} shopName={shop.shop_name} />
        </div>
      )}
    </li>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}
