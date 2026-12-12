import { NotebookTextIcon } from "lucide-react";
import { Suspense } from "react";

import { HelpContactsForm } from "@/components/dashboard/help-contacts-form";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { getShopComplaints } from "@/lib/data/help";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { formatDateTimeIST } from "@/lib/utils/time";

export default function Page() {
  return (
    <PageFrame
      title="Complaints & help"
      description="Like your shop board: whom customers can call, and the complaint book."
    >
      <Suspense
        fallback={<Skeleton className="h-96 w-full max-w-xl rounded-xl" />}
      >
        <Help />
      </Suspense>
    </PageFrame>
  );
}

async function Help() {
  const shop = await requireMyApprovedShop();
  const complaints = await getShopComplaints(shop.id);
  return (
    <div className="flex flex-col gap-8">
      <HelpContactsForm
        defaultValues={{
          dsoPhone: shop.dso_phone ?? "",
          tsoPhone: shop.tso_phone ?? "",
          inspectorPhone: shop.inspector_phone ?? "",
          complaintBookAvailable: shop.complaint_book_available,
        }}
      />

      <section className="flex max-w-xl flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <NotebookTextIcon className="size-5 text-primary" aria-hidden />
          Complaints from customers
        </h2>
        <p className="text-sm text-muted-foreground">
          Written by customers in the app. You don&apos;t see their names, and
          complaints can&apos;t be deleted. The RationStock admin can read them
          too.
        </p>
        {complaints.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No complaints.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {complaints.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 p-3">
                <span className="text-xs text-muted-foreground">
                  {formatDateTimeIST(c.created_at)}
                </span>
                <span className="text-sm whitespace-pre-line">{c.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
