"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlusIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { addHoliday } from "@/actions/holidays";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { holidaySchema, type HolidayInput } from "@/lib/validations/stock";

/** "Add holiday": a date (today or later) and an optional reason. */
export function HolidayForm({ today }: { today: string }) {
  const router = useRouter();
  const form = useForm<HolidayInput>({
    resolver: zodResolver(holidaySchema),
    defaultValues: { date: "", reason: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: HolidayInput) {
    if (values.date < today) {
      form.setError("date", { message: "Choose today or a future date" });
      return;
    }
    const result = await addHoliday(values);
    if (!result.ok) {
      form.setError("date", { message: result.message });
      return;
    }
    toast.success(
      "Holiday added. Customers will see the shop as closed that day.",
    );
    form.reset({ date: "", reason: "" });
    router.refresh();
  }

  return (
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
          {...form.register("date")}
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
  );
}
