import { Suspense } from "react";

import { deleteHoliday } from "@/actions/holidays";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { HolidayEditDialog } from "@/components/dashboard/holiday-edit-dialog";
import { HolidayForm } from "@/components/dashboard/holiday-form";
import { PageFrame } from "@/components/shared/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMyApprovedShop } from "@/lib/data/shops";
import { getUpcomingHolidays, todayIST } from "@/lib/data/stock";
import { formatDateIST } from "@/lib/utils/time";
import { WEEK_DAYS } from "@/lib/validations/shop";

export default function Page() {
  return (
    <PageFrame
      title="Holidays"
      description="On these days customers see your shop as closed."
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
  const holidays = await getUpcomingHolidays(shop.id);
  const today = todayIST();
  const offDays = WEEK_DAYS.filter((day) => shop.weekly_off.includes(day.value))
    .map((day) => day.name)
    .join(", ");

  return (
    <div className="flex flex-col gap-6">
      <HolidayForm today={today} />

      {offDays && (
        <p className="text-sm text-muted-foreground">
          Weekly off ({offDays}) is already counted — no need to add it here.
          Change it on the Shop profile page.
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Upcoming holidays</h2>
        {holidays.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            No upcoming holidays.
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
                    <HolidayEditDialog holiday={holiday} today={today} />
                    <ConfirmActionButton
                      triggerLabel="Delete"
                      triggerVariant="destructive"
                      title={`Delete the holiday on ${label}?`}
                      description="Customers will see the shop's normal timings for that day."
                      confirmLabel="Delete"
                      successMessage="Holiday deleted."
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
  );
}
