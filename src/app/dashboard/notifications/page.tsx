import { BellIcon, BellOffIcon, Loader2Icon } from "lucide-react";
import { Suspense } from "react";

import { deleteAnnouncement } from "@/actions/announcements";
import { AnnouncementForm } from "@/components/dashboard/announcement-form";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeIST } from "@/lib/utils/time";
import {
  ANNOUNCEMENT_TYPE_LABELS,
  type AnnouncementType,
} from "@/lib/validations/announcement";

export default function Page() {
  return (
    <PageFrame
      title="Notifications"
      description="Post announcements for your customers. They appear in the app, and can also go to their phones."
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        }
      >
        <Announcements />
      </Suspense>
    </PageFrame>
  );
}

async function Announcements() {
  const shop = await requireMyApprovedShop();
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select(
      "id, title, body, type, target_card_types, send_push, push_sent_count, push_sent_at, created_at",
    )
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const announcements = data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <AnnouncementForm />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Sent so far</h2>
        {announcements.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            Nothing posted yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {announcements.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">
                    {ANNOUNCEMENT_TYPE_LABELS[a.type as AnnouncementType] ??
                      "Notice"}
                  </span>
                  <span>{formatDateTimeIST(a.created_at)}</span>
                  <span>
                    ·{" "}
                    {a.target_card_types
                      ? `${a.target_card_types.join(", ")} cards`
                      : "All cards"}
                  </span>
                </div>
                <p className="font-semibold">{a.title}</p>
                <p className="text-sm whitespace-pre-line">{a.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PushStatus
                    sendPush={a.send_push}
                    sentCount={a.push_sent_count}
                    sentAt={a.push_sent_at}
                  />
                  <ConfirmActionButton
                    triggerLabel="Delete"
                    triggerVariant="ghost"
                    title="Delete this announcement?"
                    description="It disappears from your customers' Notifications list. Phone notifications already delivered can't be taken back."
                    confirmLabel="Delete"
                    successMessage="Announcement deleted."
                    action={deleteAnnouncement.bind(null, a.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** "Sent to 12 devices" / "Sending…" / "In the app only" (decision: show the sent count). */
function PushStatus({
  sendPush,
  sentCount,
  sentAt,
}: {
  sendPush: boolean;
  sentCount: number | null;
  sentAt: string | null;
}) {
  if (!sendPush) {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <BellOffIcon className="size-4" aria-hidden />
        In the app only
      </span>
    );
  }
  if (sentAt === null) {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
        Sending… (refresh to update)
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-sm">
      <BellIcon className="size-4 text-primary" aria-hidden />
      {sentCount === 0
        ? "No customer has notifications on yet"
        : `Sent to ${sentCount} device${sentCount === 1 ? "" : "s"}`}
    </span>
  );
}
