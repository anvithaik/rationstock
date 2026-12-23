import { NotebookTextIcon } from "lucide-react";
import { Suspense } from "react";

import { HelpContactsForm } from "@/components/dashboard/help-contacts-form";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { getShopComplaints } from "@/lib/data/help";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { formatDateTimeIST } from "@/lib/utils/time";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.help")}
      description={t("owner.pages.helpDesc")}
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
  const t = await getT();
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
          {t("owner.pages.complaintsTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("owner.pages.complaintsBody")}
        </p>
        {complaints.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            {t("owner.pages.noComplaints")}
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
