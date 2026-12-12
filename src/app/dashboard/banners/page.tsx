import { Suspense } from "react";

import { deleteBanner } from "@/actions/banners";
import {
  BannerActiveSwitch,
  BannerEditDialog,
} from "@/components/dashboard/banner-controls";
import { BannerForm } from "@/components/dashboard/banner-form";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { currentTime, todayIST } from "@/lib/data/stock";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { formatDateIST } from "@/lib/utils/time";
import {
  bannerDays,
  bannerState,
  MAX_ACTIVE_BANNERS,
  type BannerState,
} from "@/lib/validations/banner";

const STATE_LABELS: Record<BannerState, { label: string; className: string }> =
  {
    showing: {
      label: "Showing now",
      className: "bg-stock-available/15 text-stock-available",
    },
    scheduled: { label: "Scheduled", className: "bg-muted text-foreground" },
    ended: { label: "Ended", className: "bg-muted text-muted-foreground" },
    off: { label: "Off", className: "bg-muted text-muted-foreground" },
  };

export default function Page() {
  return (
    <PageFrame
      title="Banners"
      description={`Images at the top of your customers' Home page. Up to ${MAX_ACTIVE_BANNERS} can be active.`}
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        }
      >
        <Banners />
      </Suspense>
    </PageFrame>
  );
}

async function Banners() {
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data } = await supabase
    .from("banners")
    .select("id, image_url, title, link_text, is_active, starts_at, ends_at")
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false });
  const banners = data ?? [];
  const today = todayIST();
  const now = currentTime();
  const activeCount = banners.filter((b) => {
    const state = bannerState(b, now);
    return state === "showing" || state === "scheduled";
  }).length;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <h2 className="text-lg font-semibold">Add a banner</h2>
        {activeCount >= MAX_ACTIVE_BANNERS ? (
          <p className="text-sm text-muted-foreground">
            You have {MAX_ACTIVE_BANNERS} active banners. Switch one off or
            delete one to add another (or add this one as &ldquo;not
            active&rdquo;).
          </p>
        ) : null}
        <BannerForm shopId={shop.id} today={today} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Your banners{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({activeCount} of {MAX_ACTIVE_BANNERS} active)
          </span>
        </h2>
        {banners.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No banners yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {banners.map((banner) => {
              const state = STATE_LABELS[bannerState(banner, now)];
              const days = bannerDays(banner.starts_at, banner.ends_at);
              const name = banner.title ?? "Banner";
              return (
                <li
                  key={banner.id}
                  className="flex flex-col overflow-hidden rounded-xl border bg-card"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- public Storage URL */}
                  <img
                    src={banner.image_url}
                    alt={name}
                    className="aspect-[2/1] w-full object-cover"
                  />
                  <div className="flex flex-col gap-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{name}</p>
                        {banner.link_text && (
                          <p className="truncate text-sm text-muted-foreground">
                            {banner.link_text}
                          </p>
                        )}
                      </div>
                      <BannerActiveSwitch
                        id={banner.id}
                        isActive={banner.is_active}
                        label={`Show "${name}" to customers`}
                      />
                    </div>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-semibold",
                          state.className,
                        )}
                      >
                        {state.label}
                      </span>
                      {formatDateIST(days.startDate)}
                      {" → "}
                      {days.endDate
                        ? formatDateIST(days.endDate)
                        : "no end date"}
                    </p>
                    <div className="flex gap-2">
                      <BannerEditDialog
                        shopId={shop.id}
                        today={today}
                        banner={banner}
                      />
                      <ConfirmActionButton
                        triggerLabel="Delete"
                        triggerVariant="ghost"
                        title="Delete this banner?"
                        description="It disappears from your customers' Home page."
                        confirmLabel="Delete"
                        successMessage="Banner deleted."
                        action={deleteBanner.bind(null, banner.id)}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
