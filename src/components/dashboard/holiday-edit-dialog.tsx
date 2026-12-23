"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { updateHoliday } from "@/actions/holidays";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { holidayDateProblem } from "@/lib/utils/special-days";
import { holidaySchema, type HolidayInput } from "@/lib/validations/stock";

/** "Edit" on one holiday: a dialog with its date and reason. */
export function HolidayEditDialog({
  holiday,
  today,
  weeklyOff,
}: {
  holiday: { id: string; date: string; reason: string | null };
  today: string;
  weeklyOff: number[];
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = { date: holiday.date, reason: holiday.reason ?? "" };
  const form = useForm<HolidayInput>({
    resolver: zodResolver(holidaySchema),
    defaultValues: current,
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: HolidayInput) {
    const problem = holidayDateProblem(values.date, today, weeklyOff, t);
    if (problem) {
      form.setError("date", { message: problem });
      return;
    }
    const result = await updateHoliday(holiday.id, values);
    if (!result.ok) {
      form.setError("date", { message: result.message });
      return;
    }
    toast.success(t("owner.holidayForm.updated"));
    setOpen(false);
    router.refresh();
  }

  const dateId = `holiday-${holiday.id}-date`;
  const reasonId = `holiday-${holiday.id}-reason`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Every time it opens, start from the saved values.
        if (next) form.reset(current);
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <PencilIcon aria-hidden />
        {t("owner.holidayForm.edit")}
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t("owner.holidayForm.editTitle")}</DialogTitle>
            <DialogDescription>
              {t("owner.holidayForm.editBody")}
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!errors.date}>
            <FieldLabel htmlFor={dateId}>
              {t("owner.holidayForm.date")}
            </FieldLabel>
            <Input
              id={dateId}
              type="date"
              min={today}
              aria-invalid={!!errors.date}
              {...form.register("date")}
            />
            <FieldError errors={[errors.date]} />
          </Field>
          <Field data-invalid={!!errors.reason}>
            <FieldLabel htmlFor={reasonId}>
              {t("owner.holidayForm.reason")}
            </FieldLabel>
            <Input
              id={reasonId}
              placeholder={t("owner.holidayForm.reasonPlaceholder")}
              maxLength={200}
              aria-invalid={!!errors.reason}
              {...form.register("reason")}
            />
            <FieldError errors={[errors.reason]} />
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {t("common.cancel")}
            </DialogClose>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && (
                <Loader2Icon className="animate-spin" aria-hidden />
              )}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
