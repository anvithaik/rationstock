"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlusIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { notifyHoliday } from "@/actions/announcements";
import { addHoliday } from "@/actions/holidays";
import { NotifyCustomersDialog } from "@/components/dashboard/notify-customers-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { holidayText } from "@/lib/push/messages";
import { holidayDateProblem } from "@/lib/utils/special-days";
import { holidaySchema, type HolidayInput } from "@/lib/validations/stock";

type AddedHoliday = { id: string; date: string; reason: string | null };

/**
 * "Add holiday": a date (today or later) and an optional reason.
 * A weekly off day (e.g. Sunday) is refused at once — the shop is closed
 * that day anyway. Phase 8: after saving, asks "Tell customers?".
 */
export function HolidayForm({
  today,
  shopName,
  weeklyOff,
}: {
  today: string;
  shopName: string;
  weeklyOff: number[];
}) {
  const router = useRouter();
  const [added, setAdded] = useState<AddedHoliday | null>(null);
  const form = useForm<HolidayInput>({
    resolver: zodResolver(holidaySchema),
    defaultValues: { date: "", reason: "" },
  });
  const { errors, isSubmitting } = form.formState;

  /** Show the problem as soon as a date is picked (not only on submit). */
  function checkDate(date: string) {
    const problem = holidayDateProblem(date, today, weeklyOff);
    if (problem) form.setError("date", { message: problem });
    else form.clearErrors("date");
    return problem;
  }

  async function onSubmit(values: HolidayInput) {
    if (checkDate(values.date)) return;
    const result = await addHoliday(values);
    if (!result.ok) {
      form.setError("date", { message: result.message });
      return;
    }
    toast.success(
      "Holiday added. Customers will see the shop as closed that day.",
    );
    setAdded({
      id: result.data.id,
      date: values.date,
      reason: values.reason?.trim() || null,
    });
    form.reset({ date: "", reason: "" });
    router.refresh();
  }

  const autoText = added
    ? holidayText(shopName, added.date, added.reason)
    : null;

  return (
    <>
      {added && autoText && (
        <NotifyCustomersDialog
          key={added.id}
          open
          onOpenChange={(open) => {
            if (!open) setAdded(null);
          }}
          heading="Tell customers about this holiday?"
          previews={[{ to: "All card holders", text: autoText }]}
          editSeed={autoText}
          onSend={(custom) => notifyHoliday({ holidayId: added.id, custom })}
        />
      )}
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start"
      >
        <Field data-invalid={!!errors.date} className="sm:w-52">
          <FieldLabel htmlFor="holiday-date">Date</FieldLabel>
          <Input
            id="holiday-date"
            type="date"
            min={today}
            aria-invalid={!!errors.date}
            {...form.register("date", {
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                checkDate(e.target.value),
            })}
          />
          <FieldError errors={[errors.date]} />
        </Field>
        <Field data-invalid={!!errors.reason} className="flex-1">
          <FieldLabel htmlFor="holiday-reason">Reason (optional)</FieldLabel>
          <Input
            id="holiday-reason"
            placeholder="e.g. Onam, stock audit"
            maxLength={200}
            aria-invalid={!!errors.reason}
            {...form.register("reason")}
          />
          <FieldError errors={[errors.reason]} />
        </Field>
        <Button type="submit" disabled={isSubmitting} className="sm:mt-7">
          {isSubmitting ? (
            <Loader2Icon className="animate-spin" aria-hidden />
          ) : (
            <CalendarPlusIcon aria-hidden />
          )}
          Add holiday
        </Button>
      </form>
    </>
  );
}
