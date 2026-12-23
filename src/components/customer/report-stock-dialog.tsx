"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FlagIcon, Loader2Icon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { reportStock } from "@/actions/customer";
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
import { Textarea } from "@/components/ui/textarea";
import {
  stockReportSchema,
  type StockReportInput,
} from "@/lib/validations/customer";

/** "Report wrong info" on one stock row -> stock_reports (Phase 6 Q2). */
export function ReportStockDialog({
  stockId,
  itemName,
  alreadyReported,
  onReported,
}: {
  stockId: string;
  itemName: string;
  alreadyReported: boolean;
  onReported: (stockId: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const form = useForm<StockReportInput>({
    resolver: zodResolver(stockReportSchema),
    defaultValues: { stockId, reason: "" },
  });
  const { errors, isSubmitting } = form.formState;

  if (alreadyReported) {
    return (
      <span className="text-xs text-muted-foreground">
        {t("report.reported")}
      </span>
    );
  }

  async function onSubmit(values: StockReportInput) {
    const result = await reportStock(values);
    if (!result.ok) {
      form.setError("reason", { message: result.message });
      return;
    }
    toast.success(t("report.sent"));
    setOpen(false);
    onReported(stockId);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset({ stockId, reason: "" });
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="link"
            className="h-auto min-h-11 px-0 text-xs text-muted-foreground"
          />
        }
      >
        <FlagIcon aria-hidden />
        {t("report.trigger")}
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t("report.title", { item: itemName })}</DialogTitle>
            <DialogDescription>{t("report.body")}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!errors.reason}>
            <FieldLabel htmlFor={`report-${stockId}`}>
              {t("report.label")}
            </FieldLabel>
            <Textarea
              id={`report-${stockId}`}
              rows={3}
              maxLength={500}
              placeholder={t("report.placeholder")}
              aria-invalid={!!errors.reason}
              {...form.register("reason")}
            />
            <FieldError errors={[errors.reason]} />
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {t("common.cancel")}
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2Icon className="animate-spin" aria-hidden />
              )}
              {t("report.send")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
