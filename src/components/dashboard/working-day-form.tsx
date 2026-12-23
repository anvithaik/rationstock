"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheckIcon, Loader2Icon, PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { notifyHoliday } from "@/actions/announcements";
import { addWorkingDay, updateWorkingDay } from "@/actions/holidays";
import { NotifyCustomersDialog } from "@/components/dashboard/notify-customers-dialog";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { workingDayText } from "@/lib/push/messages";
import { workingDayDateProblem } from "@/lib/utils/special-days";
import {
  workingDaySchema,
  type WorkingDayInput,
} from "@/lib/validations/stock";

export type SavedWorkingDay = {
  id: string;
  date: string;
  reason: string | null;
  opening_time: string | null;
  closing_time: string | null;
};

type Props = {
  today: string;
  weeklyOff: number[];
  /** The shop's normal timings, "HH:mm:ss" — the starting values. */
  defaultOpening: string;
  defaultClosing: string;
  shopName: string;
  /** Given = edit this one (inside a dialog). */
  existing?: SavedWorkingDay;
  onDone?: () => void;
};

const hhmm = (time: string | null | undefined) => (time ?? "").slice(0, 5);

/**
 * "Special working day": a weekly off day (e.g. a Sunday) that the
 * government made a working day. The owner picks the date and that day's
 * own opening/closing time (decision). After adding, "Tell customers?".
 */
export function WorkingDayForm({
  today,
  weeklyOff,
  defaultOpening,
  defaultClosing,
  shopName,
  existing,
  onDone,
}: Props) {
  const t = useT();
  const router = useRouter();
  const ids = useId();
  const [added, setAdded] = useState<SavedWorkingDay | null>(null);

  const empty: WorkingDayInput = {
    date: "",
    openingTime: hhmm(defaultOpening),
    closingTime: hhmm(defaultClosing),
    reason: "",
  };
  const form = useForm<WorkingDayInput>({
    resolver: zodResolver(workingDaySchema),
    defaultValues: existing
      ? {
          date: existing.date,
          openingTime: hhmm(existing.opening_time),
          closingTime: hhmm(existing.closing_time),
          reason: existing.reason ?? "",
        }
      : empty,
  });
  const { errors, isSubmitting } = form.formState;

  function checkDate(date: string) {
    const problem = workingDayDateProblem(date, today, weeklyOff, t);
    if (problem) form.setError("date", { message: problem });
    else form.clearErrors("date");
    return problem;
  }

  async function onSubmit(values: WorkingDayInput) {
    if (checkDate(values.date)) return;

    if (existing) {
      const result = await updateWorkingDay(existing.id, values);
      if (!result.ok) {
        form.setError("date", { message: result.message });
        return;
      }
      toast.success(t("owner.workingDay.updated"));
      onDone?.();
      router.refresh();
      return;
    }

    const result = await addWorkingDay(values);
    if (!result.ok) {
      form.setError("date", { message: result.message });
      return;
    }
    toast.success(t("owner.workingDay.added"));
    setAdded({
      id: result.data.id,
      date: values.date,
      reason: values.reason?.trim() || null,
      opening_time: values.openingTime,
      closing_time: values.closingTime,
    });
    form.reset(empty);
    router.refresh();
  }

  const autoText =
    added && added.opening_time && added.closing_time
      ? workingDayText(
          shopName,
          added.date,
          added.opening_time,
          added.closing_time,
          added.reason,
        )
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
          heading={t("owner.workingDay.tellTitle")}
          previews={[{ to: t("owner.notify.allHolders"), text: autoText }]}
          editSeed={autoText}
          onSend={(custom) => notifyHoliday({ holidayId: added.id, custom })}
        />
      )}
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field data-invalid={!!errors.date}>
            <FieldLabel htmlFor={`${ids}-date`}>
              {t("owner.holidayForm.date")}
            </FieldLabel>
            <Input
              id={`${ids}-date`}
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
          <Field data-invalid={!!errors.openingTime}>
            <FieldLabel htmlFor={`${ids}-open`}>
              {t("owner.workingDay.opens")}
            </FieldLabel>
            <Input
              id={`${ids}-open`}
              type="time"
              aria-invalid={!!errors.openingTime}
              {...form.register("openingTime")}
            />
            <FieldError errors={[errors.openingTime]} />
          </Field>
          <Field data-invalid={!!errors.closingTime}>
            <FieldLabel htmlFor={`${ids}-close`}>
              {t("owner.workingDay.closes")}
            </FieldLabel>
            <Input
              id={`${ids}-close`}
              type="time"
              aria-invalid={!!errors.closingTime}
              {...form.register("closingTime")}
            />
            <FieldError errors={[errors.closingTime]} />
          </Field>
        </div>
        <Field data-invalid={!!errors.reason}>
          <FieldLabel htmlFor={`${ids}-reason`}>
            {t("owner.holidayForm.reason")}
          </FieldLabel>
          <Input
            id={`${ids}-reason`}
            placeholder={t("owner.workingDay.reasonPlaceholder")}
            maxLength={200}
            aria-invalid={!!errors.reason}
            {...form.register("reason")}
          />
          <FieldError errors={[errors.reason]} />
        </Field>
        <Button type="submit" disabled={isSubmitting} className="self-start">
          {isSubmitting ? (
            <Loader2Icon className="animate-spin" aria-hidden />
          ) : (
            <CalendarCheckIcon aria-hidden />
          )}
          {existing ? t("common.save") : t("owner.workingDay.add")}
        </Button>
      </form>
    </>
  );
}

/** "Edit" on a special working day: the same form in a dialog. */
export function WorkingDayEditDialog(
  props: Omit<Props, "onDone"> & {
    existing: SavedWorkingDay;
  },
) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <PencilIcon aria-hidden />
        {t("owner.holidayForm.edit")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("owner.workingDay.editTitle")}</DialogTitle>
          <DialogDescription>
            {t("owner.workingDay.editBody")}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open → starts from the saved values each time. */}
        {open && <WorkingDayForm {...props} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
