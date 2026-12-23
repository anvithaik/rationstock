import { Badge } from "@/components/ui/badge";
import { getT } from "@/lib/i18n/server";
import { formatDateTimeIST } from "@/lib/utils/time";

export type AppealRow = {
  id: string;
  message: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
  closed_at: string | null;
};

/** The owner's requests, newest first, with the admin's reply. */
export async function AppealHistory({ appeals }: { appeals: AppealRow[] }) {
  if (appeals.length === 0) return null;
  const t = await getT();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        {t("owner.shopStatus.yourRequests")}
      </h2>
      <ul className="divide-y rounded-xl border bg-card">
        {appeals.map((appeal) => (
          <li key={appeal.id} className="flex flex-col gap-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">
                {t("owner.shopStatus.sentAt", {
                  time: formatDateTimeIST(appeal.created_at),
                })}
              </span>
              {appeal.status === "open" ? (
                <Badge variant="secondary">
                  {t("owner.shopStatus.waiting")}
                </Badge>
              ) : (
                <Badge variant="outline">{t("owner.shopStatus.closed")}</Badge>
              )}
            </div>
            <p className="break-words whitespace-pre-line">{appeal.message}</p>
            {appeal.admin_reply && (
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium">
                  {t("owner.shopStatus.adminReply")}
                  {appeal.closed_at &&
                    ` · ${formatDateTimeIST(appeal.closed_at)}`}
                </p>
                <p className="break-words whitespace-pre-line">
                  {appeal.admin_reply}
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
