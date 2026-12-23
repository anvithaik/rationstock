"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, SendIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { submitAppeal } from "@/actions/appeals";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { appealSchema, type AppealInput } from "@/lib/validations/appeal";

/** Suspended owner: "Request a review" -> shop_appeals (one open at a time). */
export function AppealForm() {
  const router = useRouter();
  const t = useT();
  const form = useForm<AppealInput>({
    resolver: zodResolver(appealSchema),
    defaultValues: { message: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: AppealInput) {
    const result = await submitAppeal(values);
    if (!result.ok) {
      form.setError("message", { message: t.maybe(result.message) });
      return;
    }
    toast.success(t("owner.shopStatus.appealSent"));
    form.reset({ message: "" });
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <Field data-invalid={!!errors.message}>
        <FieldLabel htmlFor="appeal-message" className="text-lg font-semibold">
          {t("owner.shopStatus.appealTitle")}
        </FieldLabel>
        <FieldDescription>{t("owner.shopStatus.appealHelp")}</FieldDescription>
        <Textarea
          id="appeal-message"
          rows={4}
          maxLength={1000}
          placeholder={t("owner.shopStatus.appealPlaceholder")}
          aria-invalid={!!errors.message}
          {...form.register("message")}
        />
        <FieldError errors={[errors.message]} />
      </Field>
      <Button type="submit" className="w-fit" disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2Icon className="animate-spin" aria-hidden />
        ) : (
          <SendIcon aria-hidden />
        )}
        {t("owner.shopStatus.sendRequest")}
      </Button>
    </form>
  );
}
