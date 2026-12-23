import { BellIcon, BellOffIcon, Loader2Icon } from "lucide-react";
import { Suspense } from "react";

import { deleteAnnouncement } from "@/actions/announcements";
import { AnnouncementForm } from "@/components/dashboard/announcement-form";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { formatDateTimeIST } from "@/lib/utils/time";
import {
  ANNOUNCEMENT_TYPE_LABELS,
  type AnnouncementType,
} from "@/lib/validations/announcement";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.notifications")}
      description={t("owner.notices.desc")}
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
  const t = await getT();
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
        <h2 className="text-lg font-semibold">
          {t("owner.notices.sentSoFar")}
        </h2>
        {announcements.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            {t("owner.notices.nothingYet")}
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
                    {t(
                      ANNOUNCEMENT_TYPE_LABELS[a.type as AnnouncementType] ??
                        "announcements.notice",
                    )}
                  </span>
                  <span>{formatDateTimeIST(a.created_at)}</span>
                  <span>
                    ·{" "}
                    {a.target_card_types
                      ? t("owner.notices.cards", {
                          cards: a.target_card_types.join(", "),
                        })
                      : t("owner.notices.allCards")}
                  </span>
                </div>
                <p className="font-semibold">{a.title}</p>
                <p className="text-sm whitespace-pre-line">{a.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PushStatus
                    sendPush={a.send_push}
                    sentCount={a.push_sent_count}
                    sentAt={a.push_sent_at}
                    t={t}
                  />
                  <ConfirmActionButton
                    triggerLabel={t("owner.notices.delete")}
                    triggerVariant="ghost"
                    title={t("owner.notices.deleteTitle")}
                    description={t("owner.notices.deleteBody")}
                    confirmLabel={t("owner.notices.delete")}
                    successMessage={t("owner.notices.deleted")}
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
  t,
}: {
  sendPush: boolean;
  sentCount: number | null;
  sentAt: string | null;
  t: T;
}) {
  if (!sendPush) {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <BellOffIcon className="size-4" aria-hidden />
        {t("owner.notices.appOnly")}
      </span>
    );
  }
  if (sentAt === null) {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
        {t("owner.notices.sending")}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-sm">
      <BellIcon className="size-4 text-primary" aria-hidden />
      {sentCount === 0
        ? t("owner.notices.noneOn")
        : t(
            sentCount === 1
              ? "owner.notices.sentOne"
              : "owner.notices.sentOther",
            { n: sentCount ?? 0 },
          )}
    </span>
  );
}
