import { Suspense } from "react";

import { deleteHoliday } from "@/actions/holidays";
import { HolidayEditDialog } from "@/components/dashboard/holiday-edit-dialog";
import { HolidayForm } from "@/components/dashboard/holiday-form";
import {
  WorkingDayEditDialog,
  WorkingDayForm,
} from "@/components/dashboard/working-day-form";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getUpcomingHolidays, todayIST } from "@/lib/data/stock";
import { getT } from "@/lib/i18n/server";
import { formatDateIST, formatTime12h } from "@/lib/utils/time";
import { WEEK_DAYS } from "@/lib/validations/shop";
import { weekdayOf } from "@/lib/validations/stock";

export default async function Page() {
  const t = await getT();
  return (
    <PageFrame
      title={t("owner.nav.holidays")}
      description={t("owner.holidays.desc")}
    >
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        }
      >
        <Holidays />
      </Suspense>
    </PageFrame>
  );
}

async function Holidays() {
  const shop = await requireMyApprovedShop();
  const t = await getT();
  const dayName = (value: number) => t.maybe(`days.${value}`);
  const specialDays = await getUpcomingHolidays(shop.id);
  const holidays = specialDays.filter((d) => d.kind !== "working");
  const workingDays = specialDays.filter((d) => d.kind === "working");
  const today = todayIST();
  const offDays = WEEK_DAYS.filter((day) => shop.weekly_off.includes(day.value))
    .map((day) => dayName(day.value))
    .join(", ");

  const workingDayProps = {
    today,
    weeklyOff: shop.weekly_off,
    defaultOpening: shop.opening_time,
    defaultClosing: shop.closing_time,
    shopName: shop.shop_name,
  };

  return (
    <div className="flex flex-col gap-8">
      {/* ── Holidays (closed) ─────────────────────────────────────────── */}
      <div className="flex flex-col gap-4">
        <HolidayForm
          today={today}
          shopName={shop.shop_name}
          weeklyOff={shop.weekly_off}
        />

        {offDays && (
          <p className="text-sm text-muted-foreground">
            {t("owner.holidays.weeklyOffNote", { days: offDays })}
          </p>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">
            {t("owner.holidays.upcoming")}
          </h2>
          {holidays.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
              {t("owner.holidays.noUpcoming")}
            </p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {holidays.map((holiday) => {
                const label = formatDateIST(holiday.date);
                return (
                  <li
                    key={holiday.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">{label}</span>
                      {holiday.reason && (
                        <span className="text-sm text-muted-foreground">
                          {holiday.reason}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <HolidayEditDialog
                        holiday={holiday}
                        today={today}
                        weeklyOff={shop.weekly_off}
                      />
                      <ConfirmActionButton
                        triggerLabel={t("owner.holidays.delete")}
                        triggerVariant="destructive"
                        title={t("owner.holidays.deleteTitle", { date: label })}
                        description={t("owner.holidays.deleteBody")}
                        confirmLabel={t("owner.holidays.delete")}
                        successMessage={t("owner.holidays.deleted")}
                        action={deleteHoliday.bind(null, holiday.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── Special working days (open on a weekly off day) ───────────── */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            {t("owner.holidays.specialTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("owner.holidays.specialBody")}
          </p>
        </div>

        {offDays ? (
          <div className="rounded-xl border bg-card p-4">
            <WorkingDayForm {...workingDayProps} />
          </div>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            {t("owner.holidays.noWeeklyOff")}
          </p>
        )}

        {workingDays.length > 0 && (
          <ul className="divide-y rounded-xl border bg-card">
            {workingDays.map((day) => {
              const label = formatDateIST(day.date);
              const weekday = dayName(weekdayOf(day.date));
              return (
                <li
                  key={day.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {label} ({weekday})
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t("owner.holidays.openTimes", {
                        from: day.opening_time
                          ? formatTime12h(day.opening_time)
                          : "",
                        to: day.closing_time
                          ? formatTime12h(day.closing_time)
                          : "",
                      })}
                      {day.reason ? ` · ${day.reason}` : ""}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <WorkingDayEditDialog {...workingDayProps} existing={day} />
                    <ConfirmActionButton
                      triggerLabel={t("owner.holidays.delete")}
                      triggerVariant="destructive"
                      title={t("owner.holidays.removeTitle", { date: label })}
                      description={t("owner.holidays.removeBody")}
                      confirmLabel={t("owner.holidays.remove")}
                      successMessage={t("owner.holidays.removed")}
                      action={deleteHoliday.bind(null, day.id)}
                    />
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
