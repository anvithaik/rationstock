import { StoreIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { HelpContacts } from "@/components/customer/help-contacts";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireCustomer } from "@/lib/data/customer";
import { getHelpShop } from "@/lib/data/help";

/**
 * Customer "Help" tab (user's choice, 2026-12-12: its own place in the bar,
 * moved off Home): toll free 1967, the officers' numbers from the shop
 * board, the complaint book line and "Write a complaint".
 */
export default function Page() {
  return (
    <main className="flex flex-col gap-6 px-4 py-6 md:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Complaints &amp; help</h1>
        {/* short gold line under the title (red/gold theme) */}
        <span className="h-1 w-12 rounded-full bg-secondary" aria-hidden />
        <p className="text-muted-foreground">
          Whom to call about your ration shop, and how to write a complaint.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Help />
      </Suspense>
    </main>
  );
}

async function Help() {
  const { profile } = await requireCustomer();
  if (!profile.selected_shop_id) redirect("/shops/select");
  const shop = await getHelpShop(profile.selected_shop_id);
  if (!shop) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        <StoreIcon className="size-8" aria-hidden />
        Your selected ration shop can&apos;t be shown right now.
        <Link href="/shops/select" className={buttonVariants()}>
          Choose another shop
        </Link>
      </div>
    );
  }
  return (
    <HelpContacts
      shop={shop}
      language={profile.preferred_language === "ml" ? "ml" : "en"}
    />
  );
}
