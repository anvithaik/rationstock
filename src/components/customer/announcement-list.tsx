"use client";

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";
import { formatDateTimeIST } from "@/lib/utils/time";

const TYPE_LABELS: Record<string, { label: TKey; className: string }> = {
  stock_arrival: {
    label: "announcements.stockArrival",
    className: "bg-stock-available/15 text-stock-available",
  },
  holiday: {
    label: "announcements.holiday",
    className: "bg-stock-out/15 text-stock-out",
  },
  deadline: {
    label: "announcements.deadline",
    className: "bg-stock-low/20 text-amber-800",
  },
  general: {
    label: "announcements.notice",
    className: "bg-muted text-foreground",
  },
};

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  type: string;
  created_at: string;
};

/**
 * The shop's announcements, newest first (Home shows 3, /notifications all).
 * The shop's own title/body text is shown as written; only our labels
 * follow the language switch.
 */
export function AnnouncementList({
  announcements,
}: {
  announcements: AnnouncementRow[];
}) {
  const t = useT();
  if (announcements.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        {t("announcements.none")}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {announcements.map((a) => {
        const type = TYPE_LABELS[a.type] ?? TYPE_LABELS.general;
        return (
          <li
            key={a.id}
            className="flex flex-col gap-1 rounded-xl border bg-card p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              {type && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${type.className}`}
                >
                  {t(type.label)}
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {formatDateTimeIST(a.created_at)}
              </span>
            </div>
            <p className="font-semibold">{a.title}</p>
            <p className="text-sm whitespace-pre-line">{a.body}</p>
          </li>
        );
      })}
    </ul>
  );
}
